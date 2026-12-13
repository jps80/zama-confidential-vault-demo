"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useShield } from "@zama-fhe/react-sdk";
import { formatUnits, parseUnits, type Address, type PublicClient } from "viem";
import { useWriteContract } from "wagmi";
import { chain } from "@/lib/config";
import { describeError } from "@/lib/errors";
import { checkAcl } from "@/lib/acl";
import { balanceHandle, ERC20_ABI, underlyingOf } from "@/lib/handles";
import type { useRecorder } from "@/lib/recorder";
import type { VaultDetails } from "@/lib/vault-details";

const MINT_AMOUNT = "100";

interface Props {
  details: VaultDetails;
  account: Address;
  canWrite: boolean;
  recorder: ReturnType<typeof useRecorder>;
}

/**
 * Step 1 and 2: mint the vault's mock stablecoin (public mint on Sepolia) and shield it into
 * the confidential asset. The shielded amount is a public ERC-20 transfer, so it is visible.
 */
export function FundCard({ details, account, canWrite, recorder }: Props) {
  const client = recorder.client as PublicClient | undefined;
  const underlying = useQuery({
    queryKey: ["underlying", details.asset.address],
    queryFn: async () => {
      const address = await underlyingOf(client!, details.asset.address);
      const [symbol, decimals] = await Promise.all([
        client!.readContract({ address, abi: ERC20_ABI, functionName: "symbol" }),
        client!.readContract({ address, abi: ERC20_ABI, functionName: "decimals" }),
      ]);
      return { address, symbol, decimals };
    },
    enabled: Boolean(client),
    staleTime: Infinity,
  });
  const publicBalance = useQuery({
    queryKey: ["erc20-balance", underlying.data?.address, account],
    queryFn: () =>
      client!.readContract({ address: underlying.data!.address, abi: ERC20_ABI, functionName: "balanceOf", args: [account] }),
    enabled: Boolean(client && underlying.data),
  });

  const { mutateAsync: writeContract } = useWriteContract();
  const shield = useShield({ address: details.asset.address });

  const fund = useMutation({
    mutationFn: async () => {
      const u = underlying.data!;
      const amount = parseUnits(MINT_AMOUNT, u.decimals);
      const mintHash = await writeContract({
        address: u.address,
        abi: ERC20_ABI,
        functionName: "mint",
        args: [account, amount],
        chainId: chain.id,
      });
      await recorder.recordTx("mint", mintHash, {
        publicValues: [{ label: `Minted ${u.symbol} (public ERC-20)`, value: `${MINT_AMOUNT} ${u.symbol}` }],
      });
      await publicBalance.refetch();
      let result;
      try {
        result = await shield.mutateAsync({ amount });
      } catch (error) {
        // Say the mint went through, so a retry does not mint again by mistake.
        throw new Error(`Minted ${MINT_AMOUNT} ${u.symbol}, but shielding failed`, { cause: error });
      }
      const handle = await balanceHandle(client!, details.asset.address, account);
      const acl = await checkAcl(client!, handle, [
        { address: account, label: "Exchange (omnibus)" },
        { address: details.asset.address, label: `${details.asset.symbol} contract` },
      ]);
      await recorder.recordTx("shield", result.txHash, {
        publicValues: [{ label: "Shielded amount (public: it is an ERC-20 transfer)", value: `${MINT_AMOUNT} ${u.symbol}` }],
        handles: [{ label: `Omnibus ${details.asset.symbol} balance`, handle, contract: details.asset.address }],
        acl,
      });
      await publicBalance.refetch();
    },
  });

  return (
    <section className="card stack">
      <div className="row">
        <div>
          <p className="eyebrow">Prefund · treasury</p>
          <h3>Shield liquidity into the omnibus</h3>
        </div>
        <button className="btn btn-sm btn-primary" disabled={!canWrite || fund.isPending || !underlying.data} onClick={() => fund.mutate()}>
          {fund.isPending ? (shield.isPending ? "Shielding…" : "Minting…") : `Get ${MINT_AMOUNT} ${underlying.data?.symbol ?? ""}`}
        </button>
      </div>
      <p className="muted small">
        Omnibus public balance:{" "}
        {publicBalance.data !== undefined && underlying.data
          ? `${formatUnits(publicBalance.data, underlying.data.decimals)} ${underlying.data.symbol}`
          : "—"}
      </p>
      <p className="note">
        Testnet: mints mock {underlying.data?.symbol ?? "USDC"} (production: treasury USDC), then shields it into {details.asset.symbol}.
        Shielding is a public ERC-20 transfer, so this amount is visible on-chain. Privacy starts after it.
      </p>
      {fund.isSuccess && <p className="success">Done. The omnibus {details.asset.symbol} balance is now encrypted.</p>}
      {fund.error && <p className="error">{describeError(fund.error, "Funding failed")}</p>}
    </section>
  );
}

"use client";

// Glue between the UI and the run store: turns a tx hash into a recorded step with its
// real block, sender and contract, read from the receipt (never from what the app assumed).
import { useCallback, useMemo } from "react";
import { getAddress, type Address, type Hex } from "viem";
import { useConnection, usePublicClient } from "wagmi";
import { ACL_ADDRESS, chain, DEPOSIT_BATCHER, REDEEM_BATCHER } from "@/lib/config";
import { recordStep, type Step } from "@/lib/run";
import type { VaultDetails } from "@/lib/vault-details";

export function useRecorder(details: VaultDetails | undefined) {
  const { address: account } = useConnection();
  const client = usePublicClient({ chainId: chain.id });

  const addresses = useMemo<Record<string, Address>>(
    () => ({
      depositBatcher: DEPOSIT_BATCHER,
      redeemBatcher: REDEEM_BATCHER,
      acl: ACL_ADDRESS,
      ...(details
        ? { asset: details.asset.address, share: details.share.address, erc4626: details.erc4626 }
        : {}),
    }),
    [details],
  );

  /** Record an on-chain step from its tx hash. Returns the receipt for further reads. */
  const recordTx = useCallback(
    async (kind: Step["kind"], txHash: Hex, extra: Partial<Step> = {}) => {
      if (!account || !client) return undefined;
      const receipt = await client.waitForTransactionReceipt({ hash: txHash });
      const block = await client.getBlock({ blockNumber: receipt.blockNumber });
      const from = getAddress(receipt.from);
      recordStep(account, addresses, {
        kind,
        onChain: true,
        txHash,
        blockNumber: receipt.blockNumber.toString(),
        at: new Date(Number(block.timestamp) * 1000).toISOString(),
        from,
        to: receipt.to ? getAddress(receipt.to) : undefined,
        sentBy: from === getAddress(account) ? "user" : "keeper",
        ...extra,
      });
      return receipt;
    },
    [account, client, addresses],
  );

  /** Record an off-chain step (permit signature, balance reveal). */
  const recordOffChain = useCallback(
    (kind: Step["kind"], extra: Partial<Step> = {}) => {
      if (!account) return;
      recordStep(account, addresses, { kind, onChain: false, from: getAddress(account), sentBy: "user", ...extra });
    },
    [account, addresses],
  );

  return { account, client, addresses, recordTx, recordOffChain };
}

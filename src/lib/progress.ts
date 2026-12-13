"use client";

// Where a batch stands for one account, from chain reads only. Shared by the customer
// positions and the operations batch tracker.
import { useQuery } from "@tanstack/react-query";
import { useDecryptValues, useHasPermit } from "@zama-fhe/react-sdk";
import { useBatch } from "@zama-fhe/react-sdk/vaults";
import type { BatchRef } from "@zama-fhe/sdk/vaults";
import type { Address, Hex } from "viem";
import { usePublicClient } from "wagmi";
import { chain } from "@/lib/config";
import { BATCHER_ABI } from "@/lib/vault-details";

export function useBatchProgress(batch: (BatchRef & { joinedBlock: string }) | undefined, account: Address | undefined, permitContracts: Address[]) {
  const client = usePublicClient({ chainId: chain.id });
  const read = useBatch(batch, { account });
  const remaining = useRemainingDeposit(batch?.batcher, read.data?.deposit, permitContracts);

  // A keeper claim pays out without the app. Its Claimed event is the reliable signal: the
  // decrypted deposit can lag, and offering "claim" then sends a redundant transaction
  // (it happened in the recorded run).
  const claimed = useQuery({
    queryKey: ["claimed", batch?.batcher, batch?.batchId.toString(), account],
    queryFn: async () =>
      (
        await client!.getContractEvents({
          address: batch!.batcher,
          abi: BATCHER_ABI,
          eventName: "Claimed",
          args: { batchId: batch!.batchId, account: account! },
          fromBlock: BigInt(batch!.joinedBlock || "0"),
        })
      ).length > 0,
    enabled: Boolean(client && account && batch) && read.data?.state === "finalized",
    refetchInterval: (q) => (q.state.data ? false : 15_000),
  });

  const state = read.data?.state;
  const paidOut =
    (state === "finalized" && claimed.data === true) ||
    (remaining === 0n && (state === "finalized" || state === "canceled"));

  return { read, remaining, paidOut, claimPending: state === "finalized" && claimed.isPending };
}

/** The account's remaining deposit in the batch, decrypted under an existing permit (never prompts). */
function useRemainingDeposit(batcher: Address | undefined, deposit: Hex | null | undefined, permitContracts: Address[]) {
  const { data: hasPermit } = useHasPermit({ contractAddresses: permitContracts });
  const { data } = useDecryptValues(deposit && batcher ? [{ encryptedValue: deposit, contractAddress: batcher }] : [], {
    enabled: hasPermit === true && Boolean(deposit && batcher),
  });
  const value = deposit ? data?.[deposit] : undefined;
  return typeof value === "bigint" ? value : undefined;
}

/** Shares for a deposit at a batch's rate, as the batcher computes them: deposit × rate / 10^decimals, rounded down. */
export function sharesFor(depositBaseUnits: bigint, rate: { rate: bigint; decimals: number }): bigint {
  return (depositBaseUnits * rate.rate) / 10n ** BigInt(rate.decimals);
}

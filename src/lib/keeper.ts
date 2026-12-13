"use client";

// ─── Discover batch steps sent by others (spec: run-recording, "step sent by someone else") ─
// The keeper dispatches, finalizes and claims without the app. Those txs are found from the
// batcher's events for the stored batch id, and recorded with their real sender.
import { decodeFunctionData, formatUnits, parseAbi, type Address, type Hex, type PublicClient } from "viem";
import { checkAcl } from "@/lib/acl";
import { balanceHandle, totalDepositsHandle, unwrapRequestIdOf } from "@/lib/handles";
import type { useRecorder } from "@/lib/recorder";
import type { StoredBatch } from "@/lib/batches";
import { BATCHER_ABI, type VaultDetails } from "@/lib/vault-details";

const CALLBACK_ABI = parseAbi([
  "function dispatchBatchCallback(uint256 batchId, uint64 unwrapAmountCleartext, bytes decryptionProof)",
]);
// The Sepolia keeper settles batches through Multicall3 (seen in the recorded run), so the
// callback is usually one call inside aggregate3, not the top-level call.
const MULTICALL3_ABI = parseAbi([
  "function aggregate3((address target, bool allowFailure, bytes callData)[] calls) payable returns ((bool success, bytes returnData)[])",
]);

/** The cleartext batch total from a finalize tx, whether called directly or via Multicall3. */
export function totalFromFinalizeInput(input: Hex, batcher: Address, batchId: bigint): bigint | undefined {
  const fromCallback = (data: Hex) => {
    try {
      const { args } = decodeFunctionData({ abi: CALLBACK_ABI, data });
      return args[0] === batchId ? args[1] : undefined;
    } catch {
      return undefined;
    }
  };
  const direct = fromCallback(input);
  if (direct !== undefined) return direct;
  try {
    const { args } = decodeFunctionData({ abi: MULTICALL3_ABI, data: input });
    for (const call of args[0]) {
      if (call.target.toLowerCase() !== batcher.toLowerCase()) continue;
      const total = fromCallback(call.callData);
      if (total !== undefined) return total;
    }
  } catch {}
  return undefined;
}

type Recorder = ReturnType<typeof useRecorder>;

export async function discoverBatchSteps(
  client: PublicClient,
  recorder: Recorder,
  batch: StoredBatch,
  account: Address,
  details: VaultDetails,
) {
  const fromBlock = BigInt(batch.joinedBlock || "0");
  const common = { address: batch.batcher, fromBlock, toBlock: "latest" as const };
  const [dispatched, finalized, canceled, claimed] = await Promise.all([
    client.getContractEvents({ ...common, abi: BATCHER_ABI, eventName: "BatchDispatched", args: { batchId: batch.batchId } }),
    client.getContractEvents({ ...common, abi: BATCHER_ABI, eventName: "BatchFinalized", args: { batchId: batch.batchId } }),
    client.getContractEvents({ ...common, abi: BATCHER_ABI, eventName: "BatchCanceled", args: { batchId: batch.batchId } }),
    client.getContractEvents({ ...common, abi: BATCHER_ABI, eventName: "Claimed", args: { batchId: batch.batchId, account } }),
  ]);
  const batchId = batch.batchId.toString();
  const batcherSubject = { address: batch.batcher, label: "Deposit batcher" };
  const you = { address: account, label: "Exchange (omnibus)" };

  for (const log of dispatched) {
    // At dispatch the batch total goes to the wrapper's unwrap, which makes it publicly decryptable.
    const [total, unwrapId] = await Promise.all([
      totalDepositsHandle(client, batch.batcher, batch.batchId),
      unwrapRequestIdOf(client, batch.batcher, batch.batchId),
    ]);
    const handles = [
      { label: `Batch #${batchId} total (all depositors)`, handle: total, contract: batch.batcher },
      { label: `Batch #${batchId} total being unwrapped (unwrap request)`, handle: unwrapId, contract: details.asset.address },
    ];
    const acl = (
      await Promise.all([
        checkAcl(client, total, [you, batcherSubject]),
        checkAcl(client, unwrapId, [you, { address: details.asset.address, label: `${details.asset.symbol} contract` }]),
      ])
    ).flat();
    await recorder.recordTx("dispatch", log.transactionHash, { batchId, handles, acl });
  }

  for (const log of finalized) {
    const publicValues = [{ label: "Exchange rate set for the batch (public)", value: log.args.exchangeRate?.toString() ?? "?" }];
    const tx = await client.getTransaction({ hash: log.transactionHash });
    const total = totalFromFinalizeInput(tx.input, batch.batcher, batch.batchId);
    if (total !== undefined) {
      publicValues.unshift({
        label: "Batch total, decrypted publicly by the KMS and checked on-chain",
        value: `${formatUnits(total, details.asset.decimals)} ${details.asset.symbol}`,
      });
    }
    // How many accounts shared the batch: the public total hides each amount only if there are several.
    // Batches open about hourly, so 10k blocks (~33 h) before the join covers the whole batch.
    try {
      const joined = await client.getContractEvents({
        address: batch.batcher,
        abi: BATCHER_ABI,
        eventName: "Joined",
        args: { batchId: batch.batchId },
        fromBlock: fromBlock > 10_000n ? fromBlock - 10_000n : 0n,
        toBlock: log.blockNumber,
      });
      const depositors = new Set(joined.map((j) => j.args.account?.toLowerCase())).size;
      publicValues.push({ label: "Accounts that joined this batch (public)", value: String(depositors) });
    } catch {
      // RPC refused the range: leave the count out rather than guess.
    }
    await recorder.recordTx("finalize", log.transactionHash, { batchId, publicValues });
  }

  for (const log of canceled) {
    await recorder.recordTx("finalize", log.transactionHash, {
      batchId,
      publicValues: [{ label: "Outcome", value: "Batch canceled: deposits can be taken back" }],
    });
  }

  for (const log of claimed) {
    const shareHandle = await balanceHandle(client, details.share.address, account);
    const handles = [
      { label: "Shares delivered by this claim", handle: log.args.amount as Hex, contract: details.share.address },
      { label: `Omnibus ${details.share.symbol} balance`, handle: shareHandle, contract: details.share.address },
    ];
    const acl = (
      await Promise.all(
        handles.map((h) => checkAcl(client, h.handle, [you, { address: details.share.address, label: `${details.share.symbol} contract` }])),
      )
    ).flat();
    await recorder.recordTx("claim", log.transactionHash, { batchId, handles, acl });
  }
}

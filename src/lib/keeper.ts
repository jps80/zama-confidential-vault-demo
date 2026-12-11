"use client";

// ─── Discover batch steps sent by others (spec: run-recording, "step sent by someone else") ─
// The keeper dispatches, finalizes and claims without the app. Those txs are found from the
// batcher's events for the stored batch id, and recorded with their real sender.
import { decodeFunctionData, parseAbi, type Address, type Hex, type PublicClient } from "viem";
import { checkAcl } from "@/lib/acl";
import { balanceHandle, totalDepositsHandle, unwrapRequestIdOf } from "@/lib/handles";
import type { useRecorder } from "@/lib/recorder";
import type { StoredBatch } from "@/lib/batches";
import { BATCHER_ABI, type VaultDetails } from "@/lib/vault-details";

const CALLBACK_ABI = parseAbi([
  "function dispatchBatchCallback(uint256 batchId, uint64 unwrapAmountCleartext, bytes decryptionProof)",
]);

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
  const you = { address: account, label: "You" };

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
    try {
      const tx = await client.getTransaction({ hash: log.transactionHash });
      const { functionName, args } = decodeFunctionData({ abi: CALLBACK_ABI, data: tx.input });
      if (functionName === "dispatchBatchCallback") {
        publicValues.unshift({
          label: "Batch total, decrypted publicly by the KMS and checked on-chain",
          value: `${(Number(args[1]) / 10 ** details.asset.decimals).toString()} ${details.asset.symbol}`,
        });
      }
    } catch {
      // Sent through another contract: the total is still in the batcher's state, not shown here.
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
      { label: "Shares sent to you by this claim", handle: log.args.amount as Hex, contract: details.share.address },
      { label: `Your ${details.share.symbol} balance`, handle: shareHandle, contract: details.share.address },
    ];
    const acl = (
      await Promise.all(
        handles.map((h) => checkAcl(client, h.handle, [you, { address: details.share.address, label: `${details.share.symbol} contract` }])),
      )
    ).flat();
    await recorder.recordTx("claim", log.transactionHash, { batchId, handles, acl });
  }
}

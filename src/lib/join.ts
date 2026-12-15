"use client";

// After a confidential join is mined: store the batch, and record the step with the handles
// it created and their on-chain ACL. Shared by the customer subscribe flow and operations.
import type { JoinOutcome } from "@zama-fhe/sdk/vaults";
import { parseEventLogs, type Address, type PublicClient } from "viem";
import { checkAcl } from "@/lib/acl";
import { addBatch } from "@/lib/batches";
import { depositHandle, totalDepositsHandle } from "@/lib/handles";
import type { useRecorder } from "@/lib/recorder";
import { BATCHER_ABI } from "@/lib/vault-details";

export async function recordJoin(
  client: PublicClient,
  recorder: ReturnType<typeof useRecorder>,
  account: Address,
  { batches: [joined], txHashes }: JoinOutcome,
  direction: "deposit" | "redeem" = "deposit",
) {
  const txHash = txHashes[txHashes.length - 1];
  if (!joined || !txHash) throw new Error("The join returned no batch");
  const receipt = await client.waitForTransactionReceipt({ hash: txHash });
  addBatch(account, { ...joined, direction, joinedBlock: receipt.blockNumber.toString() });

  const event = parseEventLogs({ abi: BATCHER_ABI, logs: receipt.logs, eventName: "Joined" }).find(
    (log) => log.args.batchId === joined.batchId,
  );
  const [mine, total] = await Promise.all([
    // Read at the join's block: a lagging RPC node would return the state before the join.
    depositHandle(client, joined.batcher, joined.batchId, account, receipt.blockNumber),
    totalDepositsHandle(client, joined.batcher, joined.batchId, receipt.blockNumber),
  ]);
  const subjects = [
    { address: account, label: "Exchange custody (omnibus)" },
    { address: joined.batcher, label: "Deposit batcher" },
  ];
  const handles = [
    ...(event ? [{ label: direction === "redeem" ? "Shares joined for redemption" : "Amount joined by the omnibus", handle: event.args.amount, contract: joined.batcher }] : []),
    { label: `Omnibus ${direction} in batch #${joined.batchId}`, handle: mine, contract: joined.batcher },
    { label: `Batch #${joined.batchId} total (all depositors)`, handle: total, contract: joined.batcher },
  ];
  const acl = (await Promise.all(handles.map((h) => checkAcl(client, h.handle, subjects, true, receipt.blockNumber)))).flat();
  await recorder.recordTx(direction, txHash, { batchId: joined.batchId.toString(), handles, acl });
  return { batch: joined, blockNumber: receipt.blockNumber, txHash };
}

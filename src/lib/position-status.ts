"use client";

// A position's status as the customer sees it, derived from the real batch behind it.
// Also moves the ledger forward when the batch settles (Active) or is canceled (Returned).
import { useEffect } from "react";
import { getAddress, type Address } from "viem";
import { chain } from "@/lib/config";
import { activatePosition, returnPosition, type Position } from "@/lib/ledger";
import { sharesFor, useBatchProgress } from "@/lib/progress";

export const STAGES = ["Subscribed", "In batch", "Settled", "Active"] as const;

export interface PositionStatus {
  label: string;
  tone: "ok" | "wait" | "muted" | "bad";
  /** Index in STAGES reached so far (-1 before the order is placed). */
  stage: number;
}

const STATIC: Record<Position["state"], PositionStatus> = {
  submitting: { label: "Processing", tone: "wait", stage: -1 },
  pending: { label: "Pending", tone: "wait", stage: 0 },
  active: { label: "Active", tone: "ok", stage: 3 },
  returned: { label: "Returned", tone: "muted", stage: 0 },
  failed: { label: "Failed", tone: "bad", stage: -1 },
};

/** For a pending position: follow its batch. Other states are final and need no chain read. */
export function usePositionStatus(position: Position, custody: Address | undefined, permitContracts: Address[]): PositionStatus {
  const tracked = position.state === "pending" && position.batch;
  const ref = tracked
    ? {
        chainId: chain.id,
        batcher: getAddress(position.batch!.batcher),
        batchId: BigInt(position.batch!.batchId),
        joinedBlock: position.batch!.joinedBlock,
      }
    : undefined;
  const { read, paidOut } = useBatchProgress(ref, custody, permitContracts);
  const batch = tracked ? read.data : undefined;

  useEffect(() => {
    if (!batch || !paidOut) return;
    if (batch.state === "finalized") activatePosition(position.id, sharesFor(BigInt(position.amount), batch.exchangeRate));
    if (batch.state === "canceled") returnPosition(position.id);
  }, [batch, paidOut, position.id, position.amount]);

  if (!tracked || !batch) return STATIC[position.state];
  if (batch.state === "dispatched") return { label: "Settling", tone: "wait", stage: 1 };
  if (batch.state === "finalized") return { label: "Settling", tone: "wait", stage: 2 };
  if (batch.state === "canceled") return { label: "Returning", tone: "wait", stage: 1 };
  return { label: "Pending", tone: "wait", stage: 1 };
}

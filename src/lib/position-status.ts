"use client";

// A position's status as the customer sees it, derived from the real batches behind it
// (deposit, then redeem). Also moves the ledger forward when a batch pays out.
import { useEffect } from "react";
import { getAddress, type Address } from "viem";
import { chain } from "@/lib/config";
import type { ExchangeId } from "@/lib/exchanges";
import { activatePosition, completeRedeem, returnPosition, type BatchLink, type Position } from "@/lib/ledger";
import { sharesFor, useBatchProgress } from "@/lib/progress";

export const STAGES = ["Subscribed", "In batch", "Settled", "Active"] as const;

export interface PositionStatus {
  label: string;
  tone: "ok" | "wait" | "muted" | "bad";
  /** Index in STAGES reached so far (-1 before the order is placed). */
  stage: number;
  /** Batch state of the deposit, for the cancel action. */
  depositState?: string;
  canCancel?: boolean;
}

const STATIC: Record<Position["state"], PositionStatus> = {
  submitting: { label: "Processing", tone: "wait", stage: -1 },
  pending: { label: "Pending", tone: "wait", stage: 0 },
  active: { label: "Active", tone: "ok", stage: 3 },
  returned: { label: "Returned", tone: "muted", stage: 0 },
  failed: { label: "Failed", tone: "bad", stage: -1 },
  cancelling: { label: "Cancelling", tone: "wait", stage: 0 },
  cancelled: { label: "Cancelled", tone: "muted", stage: 0 },
  redeeming: { label: "Redeeming", tone: "wait", stage: 3 },
  redeemed: { label: "Redeemed", tone: "muted", stage: 3 },
};

const ref = (l?: BatchLink) =>
  l ? { chainId: chain.id, batcher: getAddress(l.batcher), batchId: BigInt(l.batchId), joinedBlock: l.joinedBlock } : undefined;

export function usePositionStatus(ex: ExchangeId, position: Position, custody: Address | undefined, permitContracts: Address[]): PositionStatus {
  const tracksDeposit = position.state === "pending" || position.state === "cancelling";
  const tracksRedeem = position.state === "redeeming";
  const dep = useBatchProgress(tracksDeposit ? ref(position.batch) : undefined, custody, permitContracts);
  const red = useBatchProgress(tracksRedeem ? ref(position.redeemBatch) : undefined, custody, permitContracts);
  const depBatch = tracksDeposit ? dep.read.data : undefined;
  const redBatch = tracksRedeem ? red.read.data : undefined;

  useEffect(() => {
    if (!depBatch || !dep.paidOut || position.state !== "pending") return;
    if (depBatch.state === "finalized") activatePosition(ex, position.id, sharesFor(BigInt(position.amount), depBatch.exchangeRate));
    if (depBatch.state === "canceled") returnPosition(ex, position.id);
  }, [ex, depBatch, dep.paidOut, position.id, position.amount, position.state]);

  useEffect(() => {
    if (!redBatch || !red.paidOut || redBatch.state !== "finalized" || !position.shares) return;
    completeRedeem(ex, position.id, sharesFor(BigInt(position.shares), redBatch.exchangeRate));
  }, [ex, redBatch, red.paidOut, position.id, position.shares]);

  if (tracksRedeem && redBatch) {
    return { label: redBatch.state === "finalized" ? "Redeeming · settled" : "Redeeming", tone: "wait", stage: 3 };
  }
  if (tracksDeposit && depBatch) {
    const canCancel = depBatch.actions.includes("quit") && position.state === "pending";
    if (depBatch.state === "dispatched") return { label: "Settling", tone: "wait", stage: 1, depositState: depBatch.state };
    if (depBatch.state === "finalized") return { label: "Settling", tone: "wait", stage: 2, depositState: depBatch.state };
    if (depBatch.state === "canceled") return { label: "Returning", tone: "wait", stage: 1, depositState: depBatch.state, canCancel };
    return { label: position.state === "cancelling" ? "Cancelling" : "Pending", tone: "wait", stage: 1, depositState: depBatch.state, canCancel };
  }
  return STATIC[position.state];
}

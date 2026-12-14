"use client";

// ─── Simulated customer ledgers (spec: exchange-frontends, redemption) ─────────
// Each exchange's internal books for its one fictional customer: the part of an exchange that
// never touches the chain. SIMULATED and labelled so. Positions only move when the real batch
// behind them moves; the ledger never invents chain state.
import { useSyncExternalStore } from "react";
import type { BatchRef } from "@zama-fhe/sdk/vaults";
import { getAddress, type Address } from "viem";
import { chain } from "@/lib/config";
import type { ExchangeId } from "@/lib/exchanges";

/** Seed: 1,000 simulated USDC, in 6-decimal base units. */
const SEED_USDC = 1_000_000_000n;

export type PositionState =
  | "submitting"
  | "pending"
  | "active"
  | "returned"
  | "failed"
  | "cancelling"
  | "cancelled"
  | "redeeming"
  | "redeemed";

export interface BatchLink {
  batcher: Address;
  batchId: string;
  joinedBlock: string;
}

export interface Position {
  id: string;
  /** Asset base units (6 decimals), as a string: JSON has no bigint. */
  amount: string;
  createdAt: string;
  state: PositionState;
  /** The deposit batch the exchange joined for this subscription, and its join tx. */
  batch?: BatchLink;
  joinTx?: string;
  activeAt?: string;
  /** Shares allocated to this customer in the exchange's books, share base units. */
  shares?: string;
  /** The redeem batch the exchange joined to redeem this position. */
  redeemBatch?: BatchLink;
  redeemTx?: string;
  /** USDC credited back on redemption, asset base units. */
  returned?: string;
  closedAt?: string;
}

export interface LedgerState {
  usdc: string;
  positions: Position[];
}

const key = (ex: ExchangeId) => `ledger:${chain.id}:${ex}`;
const SERVER: LedgerState = { usdc: SEED_USDC.toString(), positions: [] };
const cache = new Map<ExchangeId, LedgerState>();
const listeners = new Set<() => void>();

function read(ex: ExchangeId): LedgerState {
  const hit = cache.get(ex);
  if (hit) return hit;
  let state: LedgerState | undefined;
  try {
    const parsed = JSON.parse(localStorage.getItem(key(ex)) ?? "null") as LedgerState | null;
    state = parsed && typeof parsed.usdc === "string" && Array.isArray(parsed.positions) ? parsed : undefined;
  } catch {}
  state ??= { usdc: SEED_USDC.toString(), positions: [] };
  cache.set(ex, state);
  return state;
}

function write(ex: ExchangeId, next: LedgerState) {
  cache.set(ex, next);
  try {
    localStorage.setItem(key(ex), JSON.stringify(next));
  } catch {}
  listeners.forEach((l) => l());
}

const update = (ex: ExchangeId, id: string, f: (p: Position) => Position) => {
  const s = read(ex);
  write(ex, { ...s, positions: s.positions.map((p) => (p.id === id ? f(p) : p)) });
};
const credit = (ex: ExchangeId, amount: bigint) => {
  const s = read(ex);
  write(ex, { ...s, usdc: (BigInt(s.usdc) + amount).toString() });
};

export function useLedger(ex: ExchangeId): LedgerState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => read(ex),
    () => SERVER,
  );
}

const link = (batch: BatchRef, joinedBlock: bigint): BatchLink => ({
  batcher: getAddress(batch.batcher),
  batchId: batch.batchId.toString(),
  joinedBlock: joinedBlock.toString(),
});

/** Debit the customer and open a position while custody submits the join. */
export function openPosition(ex: ExchangeId, amount: bigint): string {
  const s = read(ex);
  if (amount <= 0n || amount > BigInt(s.usdc)) throw new Error("Amount is above the available balance");
  const id = `sub-${Date.now()}`;
  write(ex, {
    usdc: (BigInt(s.usdc) - amount).toString(),
    positions: [{ id, amount: amount.toString(), createdAt: new Date().toISOString(), state: "submitting" }, ...s.positions],
  });
  return id;
}

export function linkPosition(ex: ExchangeId, id: string, batch: BatchRef, joinedBlock: bigint, joinTx: string) {
  update(ex, id, (p) => ({ ...p, state: "pending", joinTx, batch: link(batch, joinedBlock) }));
}

/** The order failed before reaching the chain: undo the debit. */
export function failPosition(ex: ExchangeId, id: string) {
  const p = read(ex).positions.find((x) => x.id === id);
  if (!p || p.state !== "submitting") return;
  update(ex, id, (x) => ({ ...x, state: "failed" }));
  credit(ex, BigInt(p.amount));
}

/** The deposit batch settled and shares reached the custody: allocate them to the customer. */
export function activatePosition(ex: ExchangeId, id: string, shares: bigint) {
  update(ex, id, (p) => (p.state === "pending" ? { ...p, state: "active", shares: shares.toString(), activeAt: new Date().toISOString() } : p));
}

/** The deposit batch was canceled by the protocol: refund the customer. */
export function returnPosition(ex: ExchangeId, id: string) {
  const p = read(ex).positions.find((x) => x.id === id);
  if (!p || p.state !== "pending") return;
  update(ex, id, (x) => ({ ...x, state: "returned", closedAt: new Date().toISOString() }));
  credit(ex, BigInt(p.amount));
}

export function setPositionState(ex: ExchangeId, id: string, state: PositionState) {
  update(ex, id, (p) => ({ ...p, state }));
}

/** Custody quit the batch before it was sent: refund the customer. */
export function cancelPosition(ex: ExchangeId, id: string) {
  const p = read(ex).positions.find((x) => x.id === id);
  if (!p || p.state === "cancelled") return;
  update(ex, id, (x) => ({ ...x, state: "cancelled", closedAt: new Date().toISOString() }));
  credit(ex, BigInt(p.amount));
}

/** Custody joined the redeem batch with this position's shares. */
export function linkRedeem(ex: ExchangeId, id: string, batch: BatchRef, joinedBlock: bigint, redeemTx: string) {
  update(ex, id, (p) => ({ ...p, state: "redeeming", redeemTx, redeemBatch: link(batch, joinedBlock) }));
}

/** The redeem batch paid out: credit the customer with the USDC value. */
export function completeRedeem(ex: ExchangeId, id: string, usdc: bigint) {
  const p = read(ex).positions.find((x) => x.id === id);
  if (!p || p.state !== "redeeming") return;
  update(ex, id, (x) => ({ ...x, state: "redeemed", returned: usdc.toString(), closedAt: new Date().toISOString() }));
  credit(ex, usdc);
}

export function resetLedger(ex: ExchangeId) {
  write(ex, { usdc: SEED_USDC.toString(), positions: [] });
}

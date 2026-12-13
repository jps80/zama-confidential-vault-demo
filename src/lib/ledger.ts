"use client";

// ─── Simulated customer ledger (spec: exchange-earn) ──────────────────────────
// Norvane Exchange's internal books for one fictional customer. This is the part of an
// exchange that never touches the chain: customer balances and Earn positions. It is
// SIMULATED and labelled as such in the UI. A position only moves when the real on-chain
// batch behind it moves (see useBatchProgress); the ledger never invents chain state.
import { useSyncExternalStore } from "react";
import type { BatchRef } from "@zama-fhe/sdk/vaults";
import { getAddress, type Address } from "viem";
import { chain } from "@/lib/config";

export const CUSTOMER = { name: "Alex Morgan", id: "NVX-204817" } as const;
/** Seed: 1,000 simulated USDC, in 6-decimal base units. */
const SEED_USDC = 1_000_000_000n;

export type PositionState = "submitting" | "pending" | "active" | "returned" | "failed";

export interface Position {
  id: string;
  /** Asset base units (6 decimals), as a string: JSON has no bigint. */
  amount: string;
  createdAt: string;
  state: PositionState;
  /** The on-chain batch the exchange's omnibus joined for this subscription. */
  batch?: { batcher: Address; batchId: string; joinedBlock: string };
  /** The custody's join transaction for this order. */
  joinTx?: string;
  /** When the position became active (ISO). */
  activeAt?: string;
  /** Shares allocated to this customer in the exchange's books, share base units. */
  shares?: string;
}

interface LedgerState {
  usdc: string;
  positions: Position[];
}

const KEY = `norvane-ledger:${chain.id}`;
const SERVER_SNAPSHOT: LedgerState = { usdc: SEED_USDC.toString(), positions: [] };
const listeners = new Set<() => void>();
let cached: LedgerState | undefined;

function read(): LedgerState {
  if (cached) return cached;
  if (typeof window === "undefined") return { usdc: SEED_USDC.toString(), positions: [] };
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "null") as LedgerState | null;
    cached = parsed && typeof parsed.usdc === "string" && Array.isArray(parsed.positions) ? parsed : undefined;
  } catch {
    cached = undefined;
  }
  cached ??= { usdc: SEED_USDC.toString(), positions: [] };
  return cached;
}

function write(next: LedgerState) {
  cached = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
  listeners.forEach((l) => l());
}

export function useLedger(): LedgerState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => SERVER_SNAPSHOT,
  );
}

/** Debit the customer and open a position while custody submits the on-chain join. */
export function openPosition(amount: bigint): string {
  const state = read();
  if (amount <= 0n || amount > BigInt(state.usdc)) throw new Error("Amount is above the available balance");
  const id = `sub-${Date.now()}`;
  write({
    usdc: (BigInt(state.usdc) - amount).toString(),
    positions: [{ id, amount: amount.toString(), createdAt: new Date().toISOString(), state: "submitting" }, ...state.positions],
  });
  return id;
}

/** Custody joined the batch: link the position to it. */
export function linkPosition(id: string, batch: BatchRef, joinedBlock: bigint, joinTx: string) {
  const state = read();
  write({
    ...state,
    positions: state.positions.map((p) =>
      p.id === id
        ? { ...p, state: "pending", joinTx, batch: { batcher: getAddress(batch.batcher), batchId: batch.batchId.toString(), joinedBlock: joinedBlock.toString() } }
        : p,
    ),
  });
}

/** The order failed before reaching the chain: undo the debit, keep the order as failed. */
export function failPosition(id: string) {
  const state = read();
  const p = state.positions.find((x) => x.id === id);
  if (!p || p.state !== "submitting") return;
  write({
    usdc: (BigInt(state.usdc) + BigInt(p.amount)).toString(),
    positions: state.positions.map((x) => (x.id === id ? { ...x, state: "failed" } : x)),
  });
}

/** The batch settled and the shares reached the omnibus: allocate them to the customer. */
export function activatePosition(id: string, shares: bigint) {
  const state = read();
  write({ ...state, positions: state.positions.map((p) => (p.id === id && p.state !== "active" ? { ...p, state: "active", shares: shares.toString(), activeAt: new Date().toISOString() } : p)) });
}

/** The batch was canceled and the deposit came back to the omnibus: refund the customer. */
export function returnPosition(id: string) {
  const state = read();
  const p = state.positions.find((x) => x.id === id);
  if (!p || p.state === "returned") return;
  write({
    usdc: (BigInt(state.usdc) + BigInt(p.amount)).toString(),
    positions: state.positions.map((x) => (x.id === id ? { ...x, state: "returned" } : x)),
  });
}

export function resetLedger() {
  write({ usdc: SEED_USDC.toString(), positions: [] });
}

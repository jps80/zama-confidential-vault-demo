"use client";

// Joined batches, kept in localStorage so a deposit survives a reload (spec: vault-deposit).
// Batch ids are bigints, which JSON cannot hold: stored as strings.
import { useSyncExternalStore } from "react";
import type { BatchRef } from "@zama-fhe/sdk/vaults";
import { getAddress, isAddress, type Address } from "viem";
import { chain } from "@/lib/config";

export interface StoredBatch extends BatchRef {
  direction: "deposit" | "redeem";
  /** Block of the join, to search keeper events from there. */
  joinedBlock: string;
}

const key = (account: Address) => `quillow-batches:${chain.id}:${account.toLowerCase()}`;
export const batchKey = (b: BatchRef) => `${b.batcher}:${b.batchId}`;

function load(account: Address): StoredBatch[] {
  try {
    const raw = JSON.parse(localStorage.getItem(key(account)) ?? "[]") as unknown;
    if (!Array.isArray(raw)) return [];
    return raw.flatMap((e: Record<string, unknown>): StoredBatch[] =>
      typeof e.batcher === "string" && isAddress(e.batcher) && typeof e.batchId === "string" && /^\d+$/.test(e.batchId)
        ? [
            {
              chainId: chain.id,
              batcher: getAddress(e.batcher),
              batchId: BigInt(e.batchId),
              direction: e.direction === "redeem" ? "redeem" : "deposit",
              joinedBlock: typeof e.joinedBlock === "string" ? e.joinedBlock : "0",
            },
          ]
        : [],
    );
  } catch {
    return [];
  }
}

const cache = new Map<string, StoredBatch[]>();
const listeners = new Set<() => void>();
let version = 0;
const NONE: StoredBatch[] = [];

function list(account: Address): StoredBatch[] {
  if (typeof window === "undefined") return NONE;
  const k = key(account);
  if (!cache.has(k)) cache.set(k, load(account));
  return cache.get(k)!;
}

function write(account: Address, next: StoredBatch[]) {
  cache.set(key(account), next);
  try {
    localStorage.setItem(
      key(account),
      JSON.stringify(next, (_k, v: unknown) => (typeof v === "bigint" ? v.toString() : v)),
    );
  } catch {}
  version += 1;
  listeners.forEach((l) => l());
}

export function addBatch(account: Address, batch: StoredBatch) {
  const current = list(account);
  if (current.some((b) => batchKey(b) === batchKey(batch))) return;
  write(account, [...current, batch]);
}

export function removeBatch(account: Address, batch: BatchRef) {
  write(account, list(account).filter((b) => batchKey(b) !== batchKey(batch)));
}

export function useBatches(account: Address | undefined): StoredBatch[] {
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => version,
    () => 0,
  );
  return account ? list(account) : NONE;
}

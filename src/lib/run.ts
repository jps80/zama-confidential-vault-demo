"use client";

// ─── Run recorder (spec: run-recording) ───────────────────────────────────────
// Every step of a live run is appended here and kept in localStorage, per account. The
// exported file drives the demo mode. It never holds keys, permits or signatures: only
// public chain data, the handles involved, ACL check results, and values the user chose
// to reveal.
import { useSyncExternalStore } from "react";
import type { Address, Hex } from "viem";
import { SDK_VERSION, chain } from "@/lib/config";
import type { AclCheck } from "@/lib/acl";
import { getLabels } from "@/lib/labels";

export type StepKind =
  | "mint"
  | "shield"
  | "permit"
  | "reveal-asset"
  | "deposit"
  | "redeem"
  | "dispatch"
  | "finalize"
  | "claim"
  | "quit"
  | "reveal-share";

export interface HandleRef {
  /** What the value is, e.g. "Your deposit in batch #12". */
  label: string;
  handle: Hex;
  /** The contract the handle belongs to (for user decryption). */
  contract: Address;
}

export interface Step {
  id: string;
  kind: StepKind;
  /** ISO time the app recorded the step (block time for steps discovered from logs). */
  at: string;
  onChain: boolean;
  txHash?: Hex;
  blockNumber?: string;
  /** Transaction sender. */
  from?: Address;
  /** Contract called. */
  to?: Address;
  /** "user" when the connected account sent it, otherwise "keeper" (any other address). */
  sentBy?: "user" | "keeper";
  batchId?: string;
  handles?: HandleRef[];
  acl?: AclCheck[];
  /** A cleartext the user revealed in the app, in display units. */
  revealed?: { label: string; value: string; symbol: string };
  /** Public cleartexts that are on-chain anyway (minted/shielded amount, exchange rate). */
  publicValues?: { label: string; value: string }[];
  /** Finalize steps: everyone who joined the batch. */
  participants?: Participant[];
  /** Finalize steps: the vault's public state just before and after settlement. */
  vault?: { before?: VaultState; after?: VaultState; assetDecimals: number; shareDecimals: number };
}

/** Public state of the ERC-4626 vault at one block (spec: batch-visibility). */
export interface VaultState {
  block: string;
  /** Underlying asset held by the vault, base units. */
  totalAssets: string;
  /** Vault shares in existence, base units. */
  totalSupply: string;
  /** Vault shares held by the confidential share wrapper (all cShare holders together). */
  wrapperShares: string;
}

/** One account in a batch, from its public Joined event. */
export interface Participant {
  address: Address;
  /** Handle of its encrypted joined amount. */
  handle: Hex;
  txHash: Hex;
}

export interface RunFile {
  schemaVersion: 1;
  app: "quillow-wallet";
  chainId: number;
  sdkVersion: string;
  account: Address;
  addresses: Record<string, Address>;
  startedAt: string;
  steps: Step[];
  /** Participant names by address (other exchanges in the same batches). */
  labels?: Record<string, string>;
  /** Which fictional exchange recorded this run. */
  exchange?: "norvane" | "kestrel";
}

const key = (account: Address) => `quillow-run:${chain.id}:${account.toLowerCase()}`;

// bigint never reaches the store: callers convert to strings first.
function load(account: Address): RunFile | undefined {
  try {
    const raw = localStorage.getItem(key(account));
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as RunFile;
    return parsed.schemaVersion === 1 ? parsed : undefined;
  } catch {
    return undefined;
  }
}

const cache = new Map<string, RunFile | undefined>();
const listeners = new Set<() => void>();
let version = 0;

function emit() {
  version += 1;
  listeners.forEach((listener) => listener());
}

export function getRun(account: Address): RunFile | undefined {
  if (typeof window === "undefined") return undefined;
  const k = key(account);
  if (!cache.has(k)) cache.set(k, load(account));
  return cache.get(k);
}

function save(run: RunFile) {
  cache.set(key(run.account), run);
  try {
    localStorage.setItem(key(run.account), JSON.stringify(run));
  } catch {
    // Storage full or blocked: the run lasts until reload; the export still works.
  }
  emit();
}

/** Append a step. A step with the same txHash and kind is merged, never added twice. */
export function recordStep(
  account: Address,
  addresses: Record<string, Address>,
  step: Omit<Step, "id" | "at"> & { at?: string },
) {
  const now = new Date().toISOString();
  const run: RunFile = getRun(account) ?? {
    schemaVersion: 1,
    app: "quillow-wallet",
    chainId: chain.id,
    sdkVersion: SDK_VERSION,
    account,
    addresses,
    startedAt: now,
    steps: [],
  };
  // Same tx and kind already recorded: merge, so a later discovery can add what an earlier one missed.
  const existing = step.txHash ? run.steps.find((s) => s.txHash === step.txHash && s.kind === step.kind) : undefined;
  if (existing) {
    const merged = { ...existing, ...step, id: existing.id, at: existing.at };
    if (JSON.stringify(merged) === JSON.stringify(existing)) return;
    save({ ...run, steps: run.steps.map((s) => (s.id === existing.id ? merged : s)) });
    return;
  }
  const full: Step = { ...step, at: step.at ?? now, id: `${run.steps.length + 1}-${step.kind}` };
  save({ ...run, addresses: { ...run.addresses, ...addresses }, steps: [...run.steps, full].sort(byTime) });
}

/** Replace a step's fields (e.g. add ACL results after a later check). */
export function updateStep(account: Address, id: string, patch: Partial<Step>) {
  const run = getRun(account);
  if (!run) return;
  save({ ...run, steps: run.steps.map((s) => (s.id === id ? { ...s, ...patch } : s)) });
}

export function clearRun(account: Address) {
  cache.delete(key(account));
  try {
    localStorage.removeItem(key(account));
  } catch {}
  emit();
}

const byTime = (a: Step, b: Step) => a.at.localeCompare(b.at);

export function useRun(account: Address | undefined): RunFile | undefined {
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => version,
    () => 0,
  );
  return account ? getRun(account) : undefined;
}

/** Download the run as run.json. */
export function exportRun(run: RunFile, exchange?: RunFile["exchange"], names: Record<string, string> = {}) {
  const withLabels: RunFile = { ...run, exchange: exchange ?? run.exchange, labels: { ...(run.labels ?? {}), ...getLabels(), ...names } };
  const blob = new Blob([JSON.stringify(withLabels, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "run.json";
  a.click();
  URL.revokeObjectURL(url);
}

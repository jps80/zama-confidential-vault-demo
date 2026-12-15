"use client";

// ─── The two exchanges (spec: exchange-frontends) ──────────────────────────────
// Both are fictional brands. Each has its own customer, ledger and custody (omnibus) address,
// and both use the same Zama confidential vault on Sepolia.
import { useSyncExternalStore } from "react";
import { getAddress, isAddress, type Address } from "viem";
import { chain } from "@/lib/config";

export type ExchangeId = "norvane" | "kestrel";

export interface Exchange {
  id: ExchangeId;
  name: string;
  tagline: string;
  /** CSS class applied to the page root. */
  theme: string;
  logo: string;
  customer: { name: string; id: string };
  /** Custody address configured at build time, if any. */
  envCustody?: Address;
}

const env = (v: string | undefined) => (v && isAddress(v) ? getAddress(v) : undefined);

export const EXCHANGES: Record<ExchangeId, Exchange> = {
  norvane: {
    id: "norvane",
    name: "Norvane",
    tagline: "Trade and earn with confidence",
    theme: "theme-norvane",
    logo: "N",
    customer: { name: "Alex Morgan", id: "NVX-204817" },
    envCustody: env(process.env.NEXT_PUBLIC_NORVANE_CUSTODY) ?? "0x25D837A43b70F517CB9a437f93d47d3A136970a9",
  },
  kestrel: {
    id: "kestrel",
    name: "Kestrel",
    tagline: "Crypto, made simple",
    theme: "theme-kestrel",
    logo: "K",
    customer: { name: "Sofia Ruiz", id: "KST-55102" },
    envCustody: env(process.env.NEXT_PUBLIC_KESTREL_CUSTODY) ?? "0x4b50A438F47Bc8CDd95326D8266187DCda52f001",
  },
};

export const exchangeFrom = (id: string | undefined): Exchange | undefined =>
  id && id in EXCHANGES ? EXCHANGES[id as ExchangeId] : undefined;

// Custody overrides set from the back-office ("use the connected account as custody").
const KEY = (id: ExchangeId) => `custody:${chain.id}:${id}`;
const listeners = new Set<() => void>();
let version = 0;

export function setCustody(id: ExchangeId, address: Address) {
  try {
    localStorage.setItem(KEY(id), getAddress(address));
  } catch {}
  version += 1;
  listeners.forEach((l) => l());
}

export function custodyOf(id: ExchangeId): Address | undefined {
  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem(KEY(id));
      if (stored && isAddress(stored)) return getAddress(stored);
    } catch {}
  }
  return EXCHANGES[id].envCustody;
}

/** The exchange's custody address, reactive to back-office changes. */
export function useCustody(id: ExchangeId): Address | undefined {
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => version,
    () => 0,
  );
  return custodyOf(id);
}

/** Which exchange an address is the custody of, if any (to name participants). */
export function exchangeOfAddress(address: string): Exchange | undefined {
  const a = getAddress(address);
  return Object.values(EXCHANGES).find((x) => custodyOf(x.id) === a);
}

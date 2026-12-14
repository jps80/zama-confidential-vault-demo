"use client";

// Names of the exchanges taking part in batches, by address (spec: multi-exchange).
// Kept locally; copied into exported runs so the replay can label participants.
import { getAddress, type Address } from "viem";
import { chain } from "@/lib/config";

const KEY = `norvane-participants:${chain.id}`;

export function getLabels(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, string>;
    return raw && typeof raw === "object" ? raw : {};
  } catch {
    return {};
  }
}

export function setLabel(address: Address, name: string) {
  const labels = { ...getLabels(), [getAddress(address)]: name.trim() || "Other exchange" };
  try {
    localStorage.setItem(KEY, JSON.stringify(labels));
  } catch {}
}

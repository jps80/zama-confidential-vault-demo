// ─── The four moments (spec: custody-operations; design D6) ───────────────────
// How Norvane Exchange's operations team reads the flow. Each moment groups recorded steps
// and answers three questions in plain language: who signs, who can read, what is public.
import type { RunFile, Step, StepKind } from "@/lib/run";

export type MomentId = "prefund" | "subscribe" | "settle" | "deliver";

export interface Moment {
  id: MomentId;
  title: string;
  summary: string;
  kinds: StepKind[];
  whoSigns: string;
  whoCanRead: string;
  whatIsPublic: string;
}

export const MOMENTS: Moment[] = [
  {
    id: "prefund",
    title: "1 · Prefund",
    summary: "Treasury moves USDC into the omnibus address and shields it into confidential USDC (cUSDC). Done once, not per customer.",
    kinds: ["mint", "shield"],
    whoSigns: "Exchange custody (omnibus address)",
    whoCanRead: "Only the exchange can read its cUSDC balance from now on",
    whatIsPublic: "The amount shielded: it enters as a normal ERC-20 transfer",
  },
  {
    id: "subscribe",
    title: "2 · Subscribe",
    summary: "A customer subscribes in the app. Custody joins the vault's open batch with an amount encrypted before it leaves the exchange.",
    kinds: ["deposit"],
    whoSigns: "Exchange custody: one transaction",
    whoCanRead: "Only the exchange. The vault contract can add the amount up but cannot read it",
    whatIsPublic: "That the exchange joined this vault's batch. Not how much",
  },
  {
    id: "settle",
    title: "3 · Settle",
    summary: "Zama's keeper closes the batch. Only the batch total, across all depositors, is decrypted, so it can be paid into the yield vault in one transfer.",
    kinds: ["dispatch", "finalize"],
    whoSigns: "Zama's keeper (or anyone): the exchange signs nothing",
    whoCanRead: "Everyone can read the batch total. Nobody can read any single deposit",
    whatIsPublic: "The batch total and the exchange rate. Not the exchange's share of it",
  },
  {
    id: "deliver",
    title: "4 · Deliver & reconcile",
    summary: "The keeper delivers the vault shares to the omnibus address as a confidential token. The exchange decrypts its own position and allocates shares to customers in its ledger.",
    kinds: ["claim", "quit", "permit", "reveal-asset", "reveal-share"],
    whoSigns: "Keeper delivers (permissionless). The exchange signs one off-chain permit to read",
    whoCanRead: "Only the exchange, with its custody key's permit. The keeper cannot",
    whatIsPublic: "That shares moved to the omnibus address. Not how many",
  },
];

/** Steps of a run that belong to a moment, oldest first. Initial zero-balance reveals are dropped. */
export function stepsFor(run: RunFile | undefined, moment: Moment): Step[] {
  if (!run) return [];
  return run.steps.filter((s) => moment.kinds.includes(s.kind) && !(s.revealed && s.revealed.value === "0"));
}

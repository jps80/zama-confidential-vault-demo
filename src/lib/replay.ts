// ─── Guided replay (spec: demo-replay) ─────────────────────────────────────────
// Turns a recorded run into scenes: what Norvane's customer saw, and what happened under
// the hood. Every on-chain value comes from the run; nothing is generated. When a value is
// missing from the run, the scene says so instead of filling it in.
import type { AclCheck } from "@/lib/acl";
import { getAddress } from "viem";
import { short } from "@/lib/config";
import { EXCHANGES } from "@/lib/exchanges";
import type { HandleRef, RunFile, Step, VaultState } from "@/lib/run";

export interface CustomerScreen {
  view: "earn" | "processing" | "position";
  status?: "Pending" | "Settling" | "Active";
  /** Stage reached in Subscribed / In batch / Settled / Active. */
  stage?: number;
  amount?: string;
  shares?: string;
}

export interface Hood {
  whoSigned: string;
  whoCanSee: string;
  zama: string[];
  tx?: { hash: string; label: string };
  handles?: HandleRef[];
  acl?: AclCheck[];
  publicValues?: { label: string; value: string }[];
}

export interface ViewRow {
  label: string;
  value: string;
  /** Show the value as a handle / code. */
  mono?: boolean;
  /** Tone of the value: "secret" for ciphertext, "public" for public cleartext, "clear" for cleartext Norvane reads. */
  tone?: "secret" | "public" | "clear" | "muted";
  /** A participant's name: never rewritten. */
  participant?: boolean;
}

/** The same values seen by anyone on-chain and by Norvane (spec: batch-visibility). */
export interface Visibility {
  publicRows: ViewRow[];
  norvaneRows: ViewRow[];
}

export interface Scene {
  id: string;
  title: string;
  plain: string;
  at?: string;
  customer: CustomerScreen;
  hood?: Hood;
  /** Bullet list for scenes without a transaction (intro, wait, recap). */
  points?: string[];
  visibility?: Visibility;
}

export interface ReplayModel {
  scenes: Scene[];
  exchange: { id: string; name: string; logo: string; theme: string; customer: string };
  omitted: { hash: string; reason: string }[];
  recordedOn: string;
}

const minutes = (from?: string, to?: string) =>
  from && to ? Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 60000)) : undefined;

/**
 * Amount the omnibus joined with, derived only from values the exchange itself decrypted:
 * 1. shares this batch delivered = share balance after its claim − share balance before its join,
 *    converted back with the public batch rate; or
 * 2. cUSDC balance before the join − cUSDC balance after it, minus the other own joins in between
 *    whose amounts are known from (1).
 */
function depositAmount(run: RunFile, join: Step | undefined): string | undefined {
  if (!join) return undefined;
  const joins = run.steps.filter((s) => s.kind === "deposit" && s.batchId).sort((a, b) => a.at.localeCompare(b.at));
  const reveals = (kind: Step["kind"]) => run.steps.filter((s) => s.kind === kind && s.revealed);

  const fromShares = (j: Step): number | undefined => {
    const next = joins.find((o) => o.at > j.at);
    const prev = [...joins].reverse().find((o) => o.at < j.at);
    const claim = run.steps.find((s) => s.kind === "claim" && s.batchId === j.batchId);
    const finalize = run.steps.find((s) => s.kind === "finalize" && s.batchId === j.batchId);
    const rate = finalize?.publicValues?.find((v) => v.label.startsWith("Exchange rate"))?.value;
    if (!claim || !rate || !finalize?.vault) return undefined;
    const prevClaim = prev && run.steps.find((s) => s.kind === "claim" && s.batchId === prev.batchId);
    const after = reveals("reveal-share").find((s) => s.at > claim.at && (!next || s.at < next.at));
    const before = [...reveals("reveal-share")].reverse().find((s) => s.at < j.at && (!prevClaim || s.at > prevClaim.at));
    if (!after || !before) return undefined;
    const shares = Number(after.revealed!.value) - Number(before.revealed!.value);
    const perUsdc = (Number(rate) * 10 ** finalize.vault.assetDecimals) / 10 ** finalize.vault.shareDecimals;
    return shares > 0 && perUsdc > 0 ? shares / perUsdc : undefined;
  };

  const direct = fromShares(join);
  if (direct !== undefined) return String(direct);

  const before = [...reveals("reveal-asset")].reverse().find((s) => s.at < join.at && s.revealed!.value !== "0");
  const after = reveals("reveal-asset").find((s) => s.at > join.at);
  if (!before || !after) return undefined;
  let spent = Number(before.revealed!.value) - Number(after.revealed!.value);
  for (const other of joins.filter((o) => o !== join && o.at > before.at && o.at < after.at)) {
    const known = fromShares(other);
    if (known === undefined) return undefined;
    spent -= known;
  }
  return spent > 0 ? String(Math.round(spent * 1e6) / 1e6) : undefined;
}

/**
 * Fallback: the public batch total minus the other participants' amounts, when every other
 * participant's amount is known from its own recorded run (each derived from its own reveals).
 */
function amountFromOthers(run: RunFile, join: Step | undefined, others: RunFile[]): string | undefined {
  if (!join?.batchId) return undefined;
  const finalize = run.steps.find((s) => s.kind === "finalize" && s.batchId === join.batchId);
  const total = Number(finalize?.publicValues?.find((v) => v.label.startsWith("Batch total"))?.value.split(" ")[0]);
  const participants = finalize?.participants ?? [];
  if (!Number.isFinite(total) || participants.length === 0) return undefined;
  let rest = total;
  for (const p of participants) {
    if (getAddress(p.address) === getAddress(run.account)) continue;
    const other = others.find((o) => getAddress(o.account) === getAddress(p.address));
    const otherJoin = other?.steps.find((s) => s.kind === "deposit" && s.batchId === join.batchId);
    const known = other && otherJoin ? depositAmount(other, otherJoin) : undefined;
    if (known === undefined) return undefined;
    rest -= Number(known);
  }
  return rest > 0 ? String(Math.round(rest * 1e6) / 1e6) : undefined;
}

const handleOf = (step: Step | undefined, match: RegExp) => step?.handles?.find((h) => match.test(h.label))?.handle;

function nameOf(run: RunFile, address: string): string {
  const a = getAddress(address);
  if (a === getAddress(run.account)) return EXCHANGES[run.exchange ?? "norvane"].name;
  const labels = Object.fromEntries(Object.entries(run.labels ?? {}).map(([k, v]) => [getAddress(k), v]));
  return labels[a] ?? `Other participant ${short(a)}`;
}

function units(raw: string, decimals: number): string {
  const n = Number(raw) / 10 ** decimals;
  return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

function vaultRows(v: Step["vault"]): { publicRows: ViewRow[] } {
  if (!v || (!v.before && !v.after)) return { publicRows: [] };
  const fmtA = (s?: VaultState) => (s ? `${units(s.totalAssets, v.assetDecimals)} USDC` : "—");
  const fmtW = (s?: VaultState) => (s ? units(s.wrapperShares, v.shareDecimals) : "—");
  return {
    publicRows: [
      { label: "Yield vault, total USDC (before → after)", value: `${fmtA(v.before)} → ${fmtA(v.after)}`, tone: "public" },
      { label: "Vault shares held by all confidential holders together", value: `${fmtW(v.before)} → ${fmtW(v.after)}`, tone: "public" },
    ],
  };
}

export function buildReplay(run: RunFile, others: RunFile[] = []): ReplayModel {
  const step = (kind: Step["kind"], pred: (s: Step) => boolean = () => true) =>
    run.steps.find((s) => s.kind === kind && pred(s));
  const shield = step("shield");
  const join = step("deposit");
  const batchId = join?.batchId;
  const inBatch = (s: Step) => s.batchId === batchId;
  const dispatch = step("dispatch", inBatch);
  const finalize = step("finalize", inBatch);
  // Prefer the keeper's claim; if custody sent it as a fallback, that is the delivery.
  const claim = step("claim", (s) => inBatch(s) && s.sentBy === "keeper") ?? step("claim", inBatch);
  const nextJoin = run.steps.find((s) => s.kind === "deposit" && join && s.at > join.at);
  const reconcile =
    run.steps.find((s) => s.kind === "reveal-share" && s.revealed && s.revealed.value !== "0" && claim && s.at > claim.at && (!nextJoin || s.at < nextJoin.at)) ??
    [...run.steps].reverse().find((s) => s.kind === "reveal-share" && s.revealed && s.revealed.value !== "0");
  const amount = depositAmount(run, join) ?? amountFromOthers(run, join, others);
  /** Whole share balance the exchange decrypted (may include earlier batches). */
  const balance = reconcile?.revealed?.value;
  /** Shares this batch delivered: deposit × public rate. Only known when the deposit amount is. */
  const shares = deliveredShares(finalize, amount);
  const waitMin = minutes(join?.at, dispatch?.at);
  const totalMin = minutes(join?.at, claim?.at);
  const shieldAmount = shield?.publicValues?.[0]?.value.replace(/USDCMock/, "USDC");
  const amountText = amount ? `${amount} USDC` : "the amount";

  const omitted = run.steps
    .filter((s) => s.kind === "claim" && s.sentBy === "user" && claim && claim.sentBy === "keeper" && s.at > claim.at && s.txHash)
    .map((s) => ({
      hash: s.txHash!,
      reason: "Redundant claim sent from custody after the keeper had already delivered the shares (an app bug, since fixed).",
    }));

  const scenes: Scene[] = [
    {
      id: "intro",
      title: "The problem",
      plain: "On a public yield vault every deposit is visible: anyone can see how much an exchange moves, when, and into which vault.",
      customer: { view: "earn" },
      points: [
        "Competitors can read the exchange's flows and its customers' appetite.",
        "Large deposits can be front-run.",
        "Norvane wants to offer on-chain yield without publishing its positions.",
        "This replay shows a real subscription on Sepolia, step by step, recorded on " +
          new Date(run.startedAt).toLocaleDateString("en-GB", { dateStyle: "medium" }) + ".",
      ],
    },
    {
      id: "prefund",
      title: "Norvane prefunds its custody",
      plain: "Before launching the product, Norvane's treasury converts USDC into confidential USDC in its omnibus custody address.",
      at: shield?.at,
      customer: { view: "earn" },
      hood: shield && {
        whoSigned: "Norvane's custody (omnibus address)",
        whoCanSee: `The ${shieldAmount ?? "amount"} entering is public (a normal token transfer). From here on, only Norvane can read its confidential balance.`,
        zama: [
          "Zama's confidential token standard (ERC-7984) wraps USDC 1:1 into cUSDC.",
          "cUSDC balances are stored encrypted on-chain; the access list says only Norvane may decrypt its own.",
        ],
        tx: shield.txHash ? { hash: shield.txHash, label: "Shield transaction" } : undefined,
        handles: shield.handles,
        acl: shield.acl,
      },
    },
    {
      id: "subscribe",
      title: "Alex subscribes",
      plain: `Alex subscribes ${amountText} in the Norvane app. Norvane places the order on-chain from its custody.`,
      at: join?.at,
      customer: { view: "processing", amount },
      hood: join && {
        whoSigned: "Norvane's custody: one transaction. Alex signs nothing.",
        whoCanSee: "Only Norvane. The vault contract can compute with the amount, but cannot read it.",
        zama: [
          "The amount is encrypted inside Norvane before it is sent, with a proof that binds it to Norvane's address.",
          "The batch contract adds it to the batch total while it stays encrypted (Fully Homomorphic Encryption).",
          "Access control on-chain: Norvane may decrypt its deposit; the contract may only compute; nobody may decrypt the total yet.",
        ],
        tx: join.txHash ? { hash: join.txHash, label: "Order transaction" } : undefined,
        handles: join.handles,
        acl: join.acl,
      },
      visibility: join && {
        publicRows: [
          { label: "Who joined the batch", value: "Norvane's custody address", tone: "public" },
          ...(handleOf(join, /joined|Amount joined/i) ? [{ label: "Norvane's amount", value: handleOf(join, /joined|Amount joined/i)!, mono: true, tone: "secret" as const }] : []),
          ...(handleOf(join, /total/i) ? [{ label: `Batch #${batchId} total so far`, value: handleOf(join, /total/i)!, mono: true, tone: "secret" as const }] : []),
        ],
        norvaneRows: [
          { label: "Who joined the batch", value: "Norvane", tone: "clear" },
          { label: "Norvane's amount", value: amount ? `${amount} USDC` : "readable by Norvane (not revealed in this run)", tone: "clear" },
          { label: `Batch #${batchId} total so far`, value: "Not readable: Norvane only sees its own amount", tone: "muted" },
        ],
      },
    },
    {
      id: "wait",
      title: "Waiting for the batch",
      plain:
        waitMin !== undefined
          ? `The order waits in the open batch. In this run, Zama's keeper closed it ${waitMin} minutes later.`
          : "The order waits in the open batch until Zama's keeper closes it.",
      at: join?.at,
      customer: { view: "position", status: "Pending", stage: 1, amount },
      points: [
        "No transaction from Norvane: other subscribers can join the same batch.",
        "The more depositors share a batch, the less its public total says about any one of them.",
        `Batch #${batchId ?? "?"} · batches settle about hourly on Sepolia.`,
      ],
    },
    {
      id: "dispatch",
      title: "The batch closes",
      plain: "Zama's keeper closes the batch. Only its total, across all depositors, is released for decryption.",
      at: dispatch?.at,
      customer: { view: "position", status: "Settling", stage: 1, amount },
      hood: dispatch && {
        whoSigned: "Zama's keeper. The call is permissionless: anyone could send it, Norvane included.",
        whoCanSee: "The batch total becomes publicly decryptable. Each depositor's amount stays encrypted.",
        zama: [
          "One encrypted number, the batch total, is marked for public decryption on-chain.",
          "It must become public to be deposited into an ordinary yield vault. Nothing else is revealed.",
        ],
        tx: dispatch.txHash ? { hash: dispatch.txHash, label: "Batch closed" } : undefined,
        handles: dispatch.handles,
        acl: dispatch.acl,
      },
    },
    {
      id: "settle",
      title: "Settlement into the vault",
      plain: "The batch total is decrypted and deposited into the yield vault in one transfer.",
      at: finalize?.at,
      customer: { view: "position", status: "Settling", stage: 2, amount },
      hood: finalize && {
        whoSigned: "Zama's keeper (permissionless).",
        whoCanSee: "Public: the batch total and the exchange rate. Not Norvane's share of it.",
        zama: [
          "Zama's key-management network decrypts by threshold: no single node can decrypt on its own.",
          "The contract checks the decryption proof on-chain before using the number.",
          "The total goes into the existing ERC-4626 vault, unchanged: Zama adds the confidential layer in front of it.",
        ],
        tx: finalize.txHash ? { hash: finalize.txHash, label: "Settlement transaction" } : undefined,
        publicValues: [
          ...(finalize.publicValues ?? [])
            .filter((v) => !v.label.startsWith("Exchange rate"))
            .map((v) => ({ label: v.label.split(",")[0], value: v.value.replace(/c?USDCMock/, "USDC") })),
          ...(finalize.publicValues?.some((v) => v.label.startsWith("Batch total"))
            ? []
            : [{ label: "Batch total", value: "visible in the settlement transaction (not captured by this recording)" }]),
          ...rateValue(finalize, amount, shares),
        ],
      },
      visibility: finalize && settleVisibility(run, withParticipants(finalize, [run, ...others]), amount, !finalize.participants?.length),
    },
    {
      id: "deliver",
      title: "Shares delivered",
      plain: "The vault shares arrive at Norvane's custody as a confidential token.",
      at: claim?.at,
      customer: { view: "position", status: "Settling", stage: 2, amount },
      hood: claim && {
        whoSigned: claim.sentBy === "keeper" ? "Zama's keeper (permissionless). It can only ever pay Norvane's address." : "Norvane's custody, as a fallback: the call is permissionless and normally sent by Zama's keeper. It can only ever pay Norvane's address.",
        whoCanSee: "Only Norvane. The keeper that sent the transaction cannot read the amount.",
        zama: [
          "Norvane's shares are computed on encrypted data: its deposit × the batch rate, never decrypted.",
          "They are delivered as a confidential share token; the access list gives Norvane alone the right to decrypt.",
        ],
        tx: claim.txHash ? { hash: claim.txHash, label: "Shares delivered" } : undefined,
        handles: claim.handles,
        acl: claim.acl,
      },
      visibility: claim && {
        publicRows: [
          { label: "Shares sent to Norvane's address", value: handleOf(claim, /delivered|sent to you/i) ?? "encrypted", mono: true, tone: "secret" },
          { label: "Sent by", value: "Zama's keeper", tone: "public" },
        ],
        norvaneRows: [
          { label: "Shares sent to Norvane's address", value: shares ? `${shares} vault shares` : "readable by Norvane", tone: "clear" },
          { label: "Sent by", value: "Zama's keeper (it cannot read the amount)", tone: "clear" },
        ],
      },
    },
    {
      id: "reconcile",
      title: "Norvane reconciles, Alex is active",
      plain: `Norvane decrypts its own share balance and credits Alex's position${totalMin !== undefined ? `, ${totalMin} minutes after the order` : ""}.`,
      at: reconcile?.at,
      customer: { view: "position", status: "Active", stage: 3, amount, shares },
      hood: reconcile && {
        whoSigned: "Norvane, off-chain: one signed permit. No transaction, no gas.",
        whoCanSee: "Only Norvane. The relayer and the key-management nodes only ever handle ciphertext.",
        zama: [
          "Zama's key-management network checks on-chain that Norvane is allowed on the value.",
          "It re-encrypts the result to a key held only by Norvane, which decrypts it locally.",
          `Norvane then allocates the shares from this batch to Alex in its own ledger${shares ? ` (${shares} shares)` : ""}${balance ? `; its total share balance is now ${balance}` : ""}.`,
        ],
      },
    },
    {
      id: "reserves",
      title: "Confidential proof of reserves",
      plain: "Norvane can prove its position to an auditor or a regulator without publishing it.",
      customer: { view: "position", status: "Active", stage: 3, amount, shares },
      hood: claim && {
        whoSigned: "Nobody: reading a position needs no transaction.",
        whoCanSee: "Norvane, and whoever Norvane delegates decryption to, for example an auditor or a reporting service.",
        zama: [
          "Every encrypted balance carries an on-chain access list. Norvane can delegate read-only decryption to an auditor in one call (Zama SDK: delegateDecryption), without sharing its custody key or revealing anything to anyone else.",
          "The key-management network enforces it: it only decrypts for addresses the access list allows.",
        ],
        handles: claim.handles?.filter((h) => /balance/i.test(h.label)),
        acl: claim.acl,
      },
      visibility: claim && {
        publicRows: [
          { label: "Norvane's vault share balance", value: handleOf(claim, /balance/i) ?? "encrypted", mono: true, tone: "secret" },
          { label: "Public decryption allowed?", value: aclSays(claim, handleOf(claim, /balance/i), "public") === false ? "No (checked on-chain)" : "—", tone: "public" },
        ],
        norvaneRows: [
          { label: "Norvane's vault share balance", value: balance ? `${balance} vault shares (all its positions)` : "readable by Norvane", tone: "clear" },
          { label: "Norvane allowed to decrypt?", value: aclSays(claim, handleOf(claim, /balance/i), run.account) === true ? "Yes (checked on-chain)" : "—", tone: "clear" },
        ],
      },
    },
    {
      id: "recap",
      title: "What Zama added",
      plain: "The same yield vault, with the exchange's flows kept private, and a clear answer to who can see what.",
      customer: { view: "position", status: "Active", stage: 3, amount, shares },
      points: [
        "Computation on encrypted data (FHE): deposits are added up and shares computed without decrypting anything.",
        "Programmable access control on-chain: every encrypted value says who may use it and who may decrypt it, and anyone can verify it.",
        "Threshold decryption: no single party holds the key; only the batch total is ever made public, with a proof checked on-chain.",
        "No change to existing DeFi: the ERC-4626 vault is untouched, and for the exchange it is a few SDK calls from its own custody.",
      ],
    },
  ];

  const ex = EXCHANGES[run.exchange ?? "norvane"];
  const first = ex.customer.name.split(" ")[0];
  const t = (x: string) => x.replace(/Norvane/g, ex.name).replace(/\bAlex\b/g, first);
  const rows = (r: ViewRow[]) => r.map((row) => (row.participant ? row : { ...row, label: t(row.label), value: t(row.value) }));
  // A scene with nothing recorded behind it is dropped rather than shown empty.
  const named = scenes.filter((sc) => sc.hood || sc.points || sc.visibility).map((sc) => ({
    ...sc,
    title: t(sc.title),
    plain: t(sc.plain),
    points: sc.points?.map(t),
    hood: sc.hood && { ...sc.hood, whoSigned: t(sc.hood.whoSigned), whoCanSee: t(sc.hood.whoCanSee), zama: sc.hood.zama.map(t) },
    visibility: sc.visibility && { publicRows: rows(sc.visibility.publicRows), norvaneRows: rows(sc.visibility.norvaneRows) },
  }));
  return {
    scenes: named,
    omitted,
    recordedOn: run.startedAt,
    exchange: { id: ex.id, name: ex.name, logo: ex.logo, theme: ex.theme, customer: ex.customer.name },
  };
}

/** Shares delivered for this deposit: amount × rate, scaled from asset to share decimals. */
function deliveredShares(finalize: Step | undefined, amount?: string): string | undefined {
  const raw = finalize?.publicValues?.find((v) => v.label.startsWith("Exchange rate"))?.value;
  const v = finalize?.vault;
  if (!raw || !amount || !v) return undefined;
  const n = (Number(amount) * Number(raw) * 10 ** v.assetDecimals) / 10 ** v.shareDecimals;
  return Number.isFinite(n) && n > 0 ? String(Math.round(n * 1e6) / 1e6) : undefined;
}

/** The batch rate as a reader can check it: shares per USDC from the run, plus the raw fixed-point value. */
function rateValue(finalize: Step, amount?: string, shares?: string) {
  const raw = finalize.publicValues?.find((v) => v.label.startsWith("Exchange rate"))?.value;
  if (!raw) return [];
  const perUsdc = amount && shares ? Number(shares) / Number(amount) : undefined;
  return [{ label: "Exchange rate", value: perUsdc !== undefined ? `${perUsdc} vault share per USDC (on-chain: ${raw}, fixed-point)` : `${raw} (fixed-point)` }];
}

/** The recorded ACL result for one handle and subject ("public" or an address), if any. */
function aclSays(step: Step, handle: string | undefined, subject: string): boolean | null | undefined {
  if (!handle) return undefined;
  const hit = step.acl?.find((a) => a.handle === handle && (subject === "public" ? a.subject === "public" : a.subject !== "public" && getAddress(a.subject) === getAddress(subject)));
  return hit?.allowed;
}

/** Settle: every participant as the public sees it (a handle) and as Norvane sees it. */
function settleVisibility(run: RunFile, finalize: Step, amount?: string, reconstructed = false): Visibility {
  const total = finalize.publicValues?.find((v) => v.label.startsWith("Batch total"))?.value.replace(/c?USDCMock/, "USDC");
  const participants = finalize.participants ?? [];
  const publicRows: ViewRow[] = [
    ...participants.map((p) => ({ label: nameOf(run, p.address), value: p.handle, mono: true, tone: "secret" as const, participant: true })),
    ...(total ? [{ label: "Batch total (everyone together)", value: total, tone: "public" as const }] : []),
    ...vaultRows(finalize.vault).publicRows,
  ];
  const norvaneRows: ViewRow[] = [
    ...participants.map((p) =>
      getAddress(p.address) === getAddress(run.account)
        ? { label: nameOf(run, p.address), value: amount ? `${amount} USDC` : "its own amount", tone: "clear" as const, participant: true }
        : { label: nameOf(run, p.address), value: "Not readable", tone: "muted" as const, participant: true },
    ),
    ...(total ? [{ label: "Batch total (everyone together)", value: total, tone: "public" as const }] : []),
    ...(total && amount && Number(total.split(" ")[0]) > Number(amount)
      ? [
          participants.length === 2
            ? { label: "Everyone else, together", value: `${Number(total.split(" ")[0]) - Number(amount)} USDC: the total minus ours. With only two participants, that is the other exchange's amount: privacy grows with the number of participants.`, tone: "muted" as const }
            : { label: "Everyone else, together", value: `${Number(total.split(" ")[0]) - Number(amount)} USDC: the total minus ours. How it splits between them stays private.`, tone: "muted" as const },
        ]
      : []),
  ];
  if (participants.length === 0) {
    publicRows.unshift({ label: "Participants", value: "not captured by this recording", tone: "muted" });
  }
  if (reconstructed && total && participants.length > 0) {
    publicRows.splice(participants.length, 0, { label: "Other participants", value: "Any other joins are public too; only the total is readable", tone: "muted" });
  }
  return { publicRows, norvaneRows };
}

/**
 * Participants of the batch: from the recorded Joined events when present, otherwise from the
 * joins recorded in each available run (real data, possibly not every participant).
 */
function withParticipants(finalize: Step, runs: RunFile[]): Step {
  if (finalize.participants && finalize.participants.length > 0) return finalize;
  const participants = runs.flatMap((r) => {
    const join = r.steps.find((s) => s.kind === "deposit" && s.batchId === finalize.batchId && s.txHash);
    const handle = join?.handles?.find((h) => /joined/i.test(h.label))?.handle;
    return join && handle ? [{ address: getAddress(r.account), handle, txHash: join.txHash! }] : [];
  });
  return { ...finalize, participants };
}

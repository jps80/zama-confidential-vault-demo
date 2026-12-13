// ─── Guided replay (spec: demo-replay) ─────────────────────────────────────────
// Turns a recorded run into scenes: what Norvane's customer saw, and what happened under
// the hood. Every on-chain value comes from the run; nothing is generated. When a value is
// missing from the run, the scene says so instead of filling it in.
import type { AclCheck } from "@/lib/acl";
import type { HandleRef, RunFile, Step } from "@/lib/run";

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

export interface Scene {
  id: string;
  title: string;
  plain: string;
  at?: string;
  customer: CustomerScreen;
  hood?: Hood;
  /** Bullet list for scenes without a transaction (intro, wait, recap). */
  points?: string[];
}

export interface ReplayModel {
  scenes: Scene[];
  omitted: { hash: string; reason: string }[];
  recordedOn: string;
}

const minutes = (from?: string, to?: string) =>
  from && to ? Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 60000)) : undefined;

/** Amount the omnibus joined with: confidential balance revealed before the join minus the one after it. */
function depositAmount(run: RunFile, join: Step | undefined): string | undefined {
  if (!join) return undefined;
  const reveals = run.steps.filter((s) => s.kind === "reveal-asset" && s.revealed);
  const before = [...reveals].reverse().find((s) => s.at < join.at && s.revealed!.value !== "0");
  const after = reveals.find((s) => s.at > join.at);
  if (!before || !after) return undefined;
  const diff = Number(before.revealed!.value) - Number(after.revealed!.value);
  return diff > 0 ? String(diff) : undefined;
}

export function buildReplay(run: RunFile): ReplayModel {
  const step = (kind: Step["kind"], pred: (s: Step) => boolean = () => true) =>
    run.steps.find((s) => s.kind === kind && pred(s));
  const shield = step("shield");
  const join = step("deposit");
  const batchId = join?.batchId;
  const inBatch = (s: Step) => s.batchId === batchId;
  const dispatch = step("dispatch", inBatch);
  const finalize = step("finalize", inBatch);
  const claim = step("claim", (s) => inBatch(s) && s.sentBy === "keeper");
  const reconcile = [...run.steps].reverse().find((s) => s.kind === "reveal-share" && s.revealed && s.revealed.value !== "0");
  const amount = depositAmount(run, join);
  const shares = reconcile?.revealed?.value;
  const waitMin = minutes(join?.at, dispatch?.at);
  const totalMin = minutes(join?.at, claim?.at);
  const shieldAmount = shield?.publicValues?.[0]?.value.replace(/USDCMock/, "USDC");
  const amountText = amount ? `${amount} USDC` : "the amount";

  const omitted = run.steps
    .filter((s) => s.kind === "claim" && s.sentBy === "user" && claim && s.at > claim.at && s.txHash)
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
            .map((v) => ({ label: v.label.split(",")[0], value: v.value.replace("USDCMock", "USDC") })),
          ...(finalize.publicValues?.some((v) => v.label.startsWith("Batch total"))
            ? []
            : [{ label: "Batch total", value: "visible in the settlement transaction (not captured by this recording)" }]),
          ...rateValue(finalize, amount, shares),
        ],
      },
    },
    {
      id: "deliver",
      title: "Shares delivered",
      plain: "The vault shares arrive at Norvane's custody as a confidential token.",
      at: claim?.at,
      customer: { view: "position", status: "Settling", stage: 2, amount },
      hood: claim && {
        whoSigned: "Zama's keeper (permissionless). It can only ever pay Norvane's address.",
        whoCanSee: "Only Norvane. The keeper that sent the transaction cannot read the amount.",
        zama: [
          "Norvane's shares are computed on encrypted data: its deposit × the batch rate, never decrypted.",
          "They are delivered as a confidential share token; the access list gives Norvane alone the right to decrypt.",
        ],
        tx: claim.txHash ? { hash: claim.txHash, label: "Shares delivered" } : undefined,
        handles: claim.handles,
        acl: claim.acl,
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
          `Norvane then allocates the shares to Alex in its own ledger${shares ? ` (${shares} shares)` : ""}.`,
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

  return { scenes, omitted, recordedOn: run.startedAt };
}

/** The batch rate as a reader can check it: shares per USDC from the run, plus the raw fixed-point value. */
function rateValue(finalize: Step, amount?: string, shares?: string) {
  const raw = finalize.publicValues?.find((v) => v.label.startsWith("Exchange rate"))?.value;
  if (!raw) return [];
  const perUsdc = amount && shares ? Number(shares) / Number(amount) : undefined;
  return [{ label: "Exchange rate", value: perUsdc !== undefined ? `${perUsdc} vault share per USDC (on-chain: ${raw}, fixed-point)` : `${raw} (fixed-point)` }];
}

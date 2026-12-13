"use client";

import { short, txUrl } from "@/lib/config";
import type { RunFile, StepKind } from "@/lib/run";

/**
 * How Norvane would build this (spec: integration-guide). The demo signs from the browser;
 * a production exchange runs the same SDK server-side and sends prepared calls through its
 * custody. Every snippet below typechecks against @zama-fhe/sdk 3.9.2.
 */

type Owner = "exchange" | "zama" | "chain";
const OWNER_LABEL: Record<Owner, string> = { exchange: "Built by Norvane", zama: "Provided by Zama", chain: "On-chain (Ethereum)" };

const COLUMNS: { owner: Owner; items: { name: string; note: string }[] }[] = [
  {
    owner: "exchange",
    items: [
      { name: "Customer app", note: "Earn page: subscribe, positions" },
      { name: "Earn service", note: "Nets subscriptions per batch window, tracks batches" },
      { name: "Internal ledger", note: "Per-customer balances and share allocation" },
      { name: "Custody signer (MPC/HSM)", note: "Holds the omnibus key; signs prepared calls" },
      { name: "Zama SDK (Node)", note: "@zama-fhe/sdk: encrypts inputs, builds calls, decrypts" },
    ],
  },
  {
    owner: "zama",
    items: [
      { name: "Relayer", note: "Input proofs and decryption requests (API key on mainnet)" },
      { name: "KMS threshold network", note: "Decrypts only for addresses the ACL allows" },
      { name: "FHE coprocessors", note: "Compute on encrypted amounts off-chain, verifiably" },
      { name: "Keeper", note: "Dispatches, settles and delivers batches (permissionless)" },
    ],
  },
  {
    owner: "chain",
    items: [
      { name: "cUSDC (ERC-7984 wrapper)", note: "Confidential USDC" },
      { name: "Deposit batcher", note: "Collects encrypted joins, one batch per window" },
      { name: "ERC-4626 yield vault", note: "The existing public vault, unchanged" },
      { name: "cShare (ERC-7984)", note: "Confidential vault shares" },
      { name: "ACL contract", note: "Who may use or decrypt each encrypted value" },
    ],
  },
];

const FLOWS = [
  ["Customer → Earn service", "Subscribe 25 USDC (internal API; ledger debit)"],
  ["Earn service → Zama SDK", "prepareDeposit(net amount): encrypts and builds the join"],
  ["Zama SDK → Relayer", "Input proof, bound to the omnibus address"],
  ["Custody → cUSDC → Batcher", "One transaction: confidentialTransferAndCall with the encrypted amount"],
  ["Keeper → Batcher → Vault", "Batch total decrypted publicly by the KMS, deposited into ERC-4626, shares wrapped as cShare"],
  ["Zama SDK → Relayer → KMS", "Reconcile: decrypt the omnibus share balance for the exchange only"],
];

const MOMENT_SNIPPETS: { title: string; kind: StepKind; code: string; note: string }[] = [
  {
    title: "Setup: one SDK instance in the Earn service",
    kind: "mint",
    note: "Server-side, with the Node relayer transport and persistent storage, as in the SDK's Node backend guide.",
    code: `import { createConfig } from "@zama-fhe/sdk/viem";
import { ZamaSDK } from "@zama-fhe/sdk";
import { node } from "@zama-fhe/sdk/node";
import { mainnet } from "@zama-fhe/sdk/chains";
import { createVaultClient, defineVault } from "@zama-fhe/sdk/vaults";

const config = createConfig({
  chains: [{ ...mainnet, auth: { __type: "ApiKeyHeader", value: RELAYER_API_KEY } }],
  publicClient,               // viem, read-only
  walletClient,               // viem, account backed by your custody
  storage: persistentStorage, // e.g. Redis: permits survive restarts
  relayers: { [mainnet.id]: node() },
});
export const sdk = new ZamaSDK(config);
export const vaults = createVaultClient(sdk);
export const USDC_VAULT = defineVault({
  id: "usdc-yield", chainId: mainnet.id,
  batchers: { deposit: DEPOSIT_BATCHER, redeem: REDEEM_BATCHER },
});`,
  },
  {
    title: "1 · Prefund: shield treasury USDC",
    kind: "shield",
    note: "Once per liquidity top-up, not per customer. The shielded amount is public.",
    code: `const cUSDC = sdk.createWrappedToken(C_USDC);
const { txHash } = await cUSDC.shield(amount); // approve + wrap, or ERC-1363`,
  },
  {
    title: "2 · Subscribe: join the batch from the omnibus",
    kind: "deposit",
    note: "prepare* returns plain calls for your custody pipeline. Send them in order, from the omnibus address: the encryption proof is bound to it. With skipBalanceCheck, check the omnibus balance yourself (step 4).",
    code: `const prepared = await vaults.prepareDeposit(
  USDC_VAULT,
  { account: OMNIBUS, amount: netAmount },
  { skipBalanceCheck: true },
);
for (const call of prepared.calls) await custody.send(call);`,
  },
  {
    title: "3 · Settle: follow the batch",
    kind: "finalize",
    note: "Zama's keeper normally does dispatch and finalize. Both are permissionless, so the exchange can push a late batch.",
    code: `const batch = await vaults.readBatch(batchRef, OMNIBUS);
if (batch.state === "finalized") ledger.allocate(batch.exchangeRate);
else if (batch.actions.includes("dispatch"))
  await custody.send(vaults.prepareDispatch(batchRef));`,
  },
  {
    title: "4 · Deliver & reconcile: read the omnibus position",
    kind: "claim",
    note: "The custody key's permit decrypts; or delegate read-only decryption to a reporting or audit service that never holds the custody key.",
    code: `const shares = await sdk.createToken(C_SHARE).balanceOf(OMNIBUS);

// Optional: a reporting service reads without the custody key
await sdk.delegations.delegateDecryption({
  contractAddress: C_SHARE, delegateAddress: REPORTING,
});
const seen = await reportingSdk.createToken(C_SHARE)
  .decryptBalanceAs({ delegatorAddress: OMNIBUS });`,
  },
];

const CHECKLIST: [string, string][] = [
  ["Relayer API key", "Required by the Zama-hosted mainnet relayer; not needed on Sepolia"],
  ["Persistent SDK storage", "The Node default is in-memory: permits and in-flight unshields are lost on restart"],
  ["Custody signing", "prepareDeposit / prepareClaim / prepareDispatch return { to, data, value } for your MPC/HSM pipeline"],
  ["Netting", "Aggregate customer subscriptions per batch window: fewer joins, less pattern leakage"],
  ["Uncertain outcomes", "On VaultJoinUnconfirmedError / TransactionOutcomeUnknownError, look up txHash before any retry"],
  ["Audit and reporting", "sdk.delegations.delegateDecryption gives read-only access without the custody key"],
  ["Vault groups", "defineVaultGroup + the vault router hide which vault the exchange chose (not used in this demo)"],
];

export function IntegrationView({ recordedRun }: { recordedRun: RunFile }) {
  const txFor = (kind: StepKind) => recordedRun.steps.find((s) => s.kind === kind && s.txHash);
  return (
    <div className="page">
      <section className="hero compact">
        <div>
          <p className="eyebrow">For Norvane&apos;s engineers</p>
          <h1>How it plugs into the exchange</h1>
          <p className="muted">
            No FHE infrastructure to run. The exchange keeps its ledger and its custody; the Zama SDK encrypts amounts,
            builds the calls custody signs, and decrypts the exchange&apos;s own balances. This demo signs from the
            browser with the React hooks of the same SDK.
          </p>
        </div>
      </section>

      <section className="panel pad">
        <div className="arch">
          {COLUMNS.map((col) => (
            <div key={col.owner} className={`arch-col arch-${col.owner}`}>
              <p className="arch-owner">{OWNER_LABEL[col.owner]}</p>
              {col.items.map((it) => (
                <div key={it.name} className="arch-box">
                  <b>{it.name}</b>
                  <span className="small muted">{it.note}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
        <ol className="flows">
          {FLOWS.map(([edge, what]) => (
            <li key={edge}>
              <b>{edge}</b> <span className="muted">— {what}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="snippets">
        {MOMENT_SNIPPETS.map((s) => {
          const tx = txFor(s.kind);
          return (
            <article key={s.title} className="panel pad">
              <div className="row">
                <h3>{s.title}</h3>
                {tx && s.kind !== "mint" && (
                  <a className="small mono" href={txUrl(tx.txHash!)} target="_blank" rel="noreferrer">
                    recorded tx {short(tx.txHash!)}
                  </a>
                )}
              </div>
              <p className="small muted">{s.note}</p>
              <pre className="code">
                <code>{s.code}</code>
              </pre>
            </article>
          );
        })}
      </section>

      <section className="panel">
        <div className="panel-head">
          <h3>Before production</h3>
        </div>
        <table className="table">
          <tbody>
            {CHECKLIST.map(([item, detail]) => (
              <tr key={item}>
                <td>
                  <b>{item}</b>
                </td>
                <td className="muted">{detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

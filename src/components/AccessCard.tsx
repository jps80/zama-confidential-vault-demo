"use client";

import { getAddress, type Address } from "viem";
import { addressUrl, short, txUrl } from "@/lib/config";
import { CATALOGUE, type ExpectedGrant, type Subject } from "@/lib/catalogue";
import type { RunFile, Step } from "@/lib/run";

/**
 * One step, explained at two levels (spec: access-transparency). The plain line is always
 * visible; the technical detail (sender, call, ACL per encrypted value, decryption path) is
 * one click away. Used by the live app and by the demo replay.
 */
export function AccessCard({ step, run, open = false }: { step: Step; run: RunFile; open?: boolean }) {
  const info = CATALOGUE[step.kind];
  const sender =
    step.sentBy === "keeper"
      ? `Zama keeper ${short(step.from ?? "")} (not the exchange)`
      : step.onChain
        ? `Exchange custody (${short(run.account)})`
        : `Exchange custody, off-chain`;

  return (
    <article className="card access">
      <p className="eyebrow">
        {info.title}
        {step.batchId && ` · batch #${step.batchId}`}
      </p>
      <p className="plain">{info.plain}</p>
      <dl className="who">
        <dt>Sent by</dt>
        <dd>{sender}</dd>
        <dt>Transaction</dt>
        <dd>
          {step.txHash ? (
            <a href={txUrl(step.txHash)} target="_blank" rel="noreferrer">
              {short(step.txHash)} · block {step.blockNumber}
            </a>
          ) : (
            "None: off-chain, no gas"
          )}
        </dd>
        {step.revealed && (
          <>
            <dt>Read by the exchange</dt>
            <dd>
              {step.revealed.value} {step.revealed.symbol}
            </dd>
          </>
        )}
        {step.publicValues?.map((v) => (
          <PublicRow key={v.label} label={v.label} value={v.value} />
        ))}
      </dl>
      <details open={open}>
        <summary>Engineering detail: call, ACL and decryption</summary>
        <dl className="who">
          <dt>Who may send</dt>
          <dd>{info.sender}</dd>
          <dt>Contract call</dt>
          <dd className="mono">{info.call}</dd>
          <dt>SDK</dt>
          <dd className="mono">{info.sdk}</dd>
          {step.to && (
            <>
              <dt>Called</dt>
              <dd>
                <a href={addressUrl(step.to)} target="_blank" rel="noreferrer" className="mono">
                  {short(step.to)}
                </a>
              </dd>
            </>
          )}
        </dl>
        {step.handles?.map((h, i) => (
          <HandleTable key={h.handle + i} step={step} run={run} index={i} expected={info.expected?.[i]} />
        ))}
        {info.sourceOnly?.map((line) => (
          <p key={line} className="small">
            <span className="badge badge-src">from contract source</span> {line}
          </p>
        ))}
        <p className="small">
          <b>Who can decrypt, how and when:</b> {info.decryption}
        </p>
      </details>
    </article>
  );
}

/** Labels in recorded runs are written to the signer ("Your …"); show them from the exchange's side. */
function asExchange(label: string): string {
  return label
    .replace(/^The amount you just joined with$/, "Amount joined by the omnibus")
    .replace(/^Shares sent to you by this claim$/, "Shares delivered by this claim")
    .replace(/^Your /, "Omnibus ");
}

function PublicRow({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt>Public</dt>
      <dd>
        {label}: <b>{value}</b>
      </dd>
    </>
  );
}

function subjectAddress(subject: Subject, run: RunFile): Address | "public" | undefined {
  switch (subject) {
    case "you":
      return run.account;
    case "batcher":
      return run.addresses.depositBatcher;
    case "asset":
      return run.addresses.asset;
    case "share":
      return run.addresses.share;
    case "public":
      return "public";
  }
}

const same = (a: string, b: string) => (a === "public" || b === "public" ? a === b : getAddress(a) === getAddress(b));

/** For one encrypted value: the expected grant from source, and what the ACL contract says. */
function HandleTable({ step, run, index, expected }: { step: Step; run: RunFile; index: number; expected?: ExpectedGrant[] }) {
  const handle = step.handles![index];
  const checks = (step.acl ?? []).filter((c) => c.handle === handle.handle);
  const rows: { label: string; expected?: ExpectedGrant; onChain?: boolean | null }[] = expected
    ? expected.map((e) => {
        const address = subjectAddress(e.subject, run);
        const check = address ? checks.find((c) => same(c.subject, address)) : undefined;
        return { label: e.subject === "you" ? "Exchange (omnibus)" : (check?.subjectLabel ?? e.subject), expected: e, onChain: check?.allowed };
      })
    : checks.map((c) => ({ label: c.subjectLabel, onChain: c.allowed }));

  return (
    <div>
      <p className="small" style={{ margin: "10px 0 0" }}>
        <b>{asExchange(handle.label)}</b> <span className="mono muted">{short(handle.handle)}</span>
      </p>
      <table>
        <thead>
          <tr>
            <th>Who</th>
            <th>Access (from source)</th>
            <th>ACL on-chain</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <td>{r.label}</td>
              <td>{r.expected ? `${r.expected.allowed ? "Yes" : "No"}: ${r.expected.grant}` : "—"}</td>
              <td>
                <Verdict expected={r.expected?.allowed} onChain={r.onChain} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Verdict({ expected, onChain }: { expected?: boolean; onChain?: boolean | null }) {
  if (onChain === undefined || onChain === null) return <span className="badge badge-src">not checked</span>;
  const text = onChain ? "allowed" : "not allowed";
  if (expected === undefined) return <span className="badge badge-src">{text}</span>;
  return expected === onChain ? (
    <span className="badge badge-ok">verified: {text}</span>
  ) : (
    <span className="badge badge-bad">mismatch: {text}</span>
  );
}

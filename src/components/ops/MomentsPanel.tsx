"use client";

import { AccessCard } from "@/components/AccessCard";
import { short, txUrl } from "@/lib/config";
import { MOMENTS, stepsFor } from "@/lib/moments";
import type { RunFile } from "@/lib/run";

/**
 * The flow in four moments (spec: custody-operations). Plain three-column table first;
 * the per-step engineering detail stays closed until opened.
 */
export function MomentsPanel({ run, source }: { run: RunFile | undefined; source: "live" | "recorded" }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <p className="eyebrow">{source === "live" ? "This custody's run" : "Recorded Sepolia run · 13 Dec 2026"}</p>
          <h3>What happened, in four moments</h3>
        </div>
      </div>
      <div className="moments">
        {MOMENTS.map((m) => {
          const steps = stepsFor(run, m);
          const onChain = steps.filter((s) => s.txHash);
          return (
            <article key={m.id} className="moment">
              <h4>{m.title}</h4>
              <p className="small">{m.summary}</p>
              <table className="table compact">
                <tbody>
                  <tr>
                    <th>Who signs</th>
                    <td>{m.whoSigns}</td>
                  </tr>
                  <tr>
                    <th>Who can read</th>
                    <td>{m.whoCanRead}</td>
                  </tr>
                  <tr>
                    <th>What is public</th>
                    <td>{m.whatIsPublic}</td>
                  </tr>
                </tbody>
              </table>
              {onChain.length > 0 ? (
                <ul className="txs">
                  {onChain.map((s) => (
                    <li key={s.id}>
                      {isRedundantClaim(run, s) && <span className="status status-bad">redundant</span>}{" "}
                      <span className={`status ${s.sentBy === "keeper" ? "status-muted" : "status-ok"}`}>
                        {s.sentBy === "keeper" ? "Zama keeper" : "Custody"}
                      </span>{" "}
                      {s.kind} · <a href={txUrl(s.txHash!)} target="_blank" rel="noreferrer" className="mono">{short(s.txHash!)}</a>
                      {s.publicValues
                        ?.filter((v) => v.label.startsWith("Batch total") || v.label.startsWith("Accounts that joined"))
                        .map((v) => (
                          <span key={v.label} className="muted small"> · {v.label.split(",")[0].replace(" (public)", "")}: <b>{v.value}</b></span>
                        ))}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted small">No transaction recorded yet.</p>
              )}
              {steps.length > 0 && run && (
                <details>
                  <summary>Engineering detail ({steps.length} step{steps.length > 1 ? "s" : ""})</summary>
                  <div className="stack">
                    {steps.map((s) => (
                      <AccessCard key={s.id} step={s} run={run} open />
                    ))}
                  </div>
                </details>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

/** A custody claim sent after the keeper already claimed the same batch (an app bug in the recorded run, since fixed). */
function isRedundantClaim(run: RunFile | undefined, step: RunFile["steps"][number]): boolean {
  if (!run || step.kind !== "claim" || step.sentBy !== "user") return false;
  return run.steps.some((s) => s.kind === "claim" && s.sentBy === "keeper" && s.batchId === step.batchId && s.at < step.at);
}

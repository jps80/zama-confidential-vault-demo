"use client";

import type { Address } from "viem";
import { short, txUrl } from "@/lib/config";
import { clearRun, exportRun, useRun } from "@/lib/run";

/** The recorded run so far: every step, its sender and its transaction. Exported for the demo. */
export function RunPanel({ account }: { account: Address | undefined }) {
  const run = useRun(account);
  return (
    <section className="card stack">
      <div className="row">
        <div>
          <p className="eyebrow">Recorder</p>
          <h3>This run, step by step</h3>
        </div>
        <div className="connect-bar">
          <button className="btn btn-sm btn-secondary" disabled={!run} onClick={() => run && exportRun(run)}>
            Export run.json
          </button>
          <button
            className="btn btn-sm btn-ghost"
            disabled={!run}
            onClick={() => account && confirm("Delete the recorded run from this browser?") && clearRun(account)}
          >
            Reset
          </button>
        </div>
      </div>
      {!run ? (
        <p className="muted small">Nothing recorded yet. Every step you take is recorded here, with its transaction.</p>
      ) : (
        <ol className="steps">
          {run.steps.map((step) => (
            <li key={step.id}>
              <span className="dot done" />
              <span>
                <b>{step.kind}</b>
                {step.batchId && ` · batch #${step.batchId}`} · {step.sentBy === "keeper" ? `keeper ${short(step.from ?? "")}` : "you"}
                {step.txHash ? (
                  <>
                    {" "}· <a href={txUrl(step.txHash)} target="_blank" rel="noreferrer">tx {short(step.txHash)}</a>
                  </>
                ) : (
                  " · off-chain"
                )}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

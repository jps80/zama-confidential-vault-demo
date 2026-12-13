"use client";

import type { Address } from "viem";
import { AccessCard } from "@/components/AccessCard";
import { clearRun, exportRun, useRun } from "@/lib/run";

/** The recorded run so far: every step, its sender and its transaction. Exported for the demo. */
export function RunPanel({ account }: { account: Address | undefined }) {
  const run = useRun(account);
  return (
    <section className="card stack">
      <div className="row">
        <div>
          <p className="eyebrow">ON-CHAIN TRANSPARENCY</p>
          <h3>Transaction & privacy explorer</h3>
          <p className="muted small">Live execution trace. Inspect transaction senders, encrypted values, access permissions and decryption events.</p>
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
        <div className="stack">
          {[...run.steps].reverse().map((step, i) => (
            <AccessCard key={step.id} step={step} run={run} open={i === 0} />
          ))}
        </div>
      )}
    </section>
  );
}

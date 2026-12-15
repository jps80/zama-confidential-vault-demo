"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CustomerMock } from "@/components/replay/CustomerMock";
import { HoodCard } from "@/components/replay/HoodCard";
import { VisibilityTable } from "@/components/replay/VisibilityTable";
import { short, txUrl } from "@/lib/config";
import { buildReplay } from "@/lib/replay";
import type { RunFile } from "@/lib/run";
import kestrel740 from "../../../data/run-2026-12-15-kestrel-batches740-741.json";
import norvane740 from "../../../data/run-2026-12-15-norvane-batch740.json";

// Real recorded runs, newest first. Each is replayed with the exchange that recorded it.
// Batch #740 (15 Dec): Norvane and Kestrel in the same batch. Replayed from Kestrel's side, from its
// recording of batches #740 and #741 (the later reveals give Kestrel's #740 amount); Norvane's run is passed along. Earlier runs (#692, #722) are kept in data/ and listed in the README.
const RUNS: { id: string; label: string; run: RunFile }[] = [
  { id: "kestrel-740", label: "Kestrel · batch #740 · 15 Dec", run: kestrel740 as unknown as RunFile },
];
const SUPPORTING: RunFile[] = [norvane740 as unknown as RunFile];

/**
 * Guided replay of the recorded Sepolia run (spec: demo-replay). No wallet, no chain reads:
 * every value and link comes from the committed run file. Arrow keys step through the scenes.
 */
export default function DemoPage() {
  const [runId, setRunId] = useState(RUNS[0].id);
  const RUN = RUNS.find((r) => r.id === runId)!.run;
  const others = [...RUNS.filter((r) => r.id !== runId).map((r) => r.run), ...SUPPORTING];
  const { scenes, omitted, exchange } = useMemo(() => buildReplay(RUN, others), [RUN]); // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0);
  const go = useCallback((d: number) => setI((x) => Math.min(scenes.length - 1, Math.max(0, x + d))), [scenes.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  const scene = scenes[i];
  const last = i === scenes.length - 1;

  return (
    <>
      <div className={`exchange ${exchange.theme}`}>
      <header className="xheader">
        <div className="xbrand">
          <span className="xlogo" aria-hidden>{exchange.logo}</span>
          <span>{exchange.name}</span>
        </div>
        <span className="replay-tag">Guided replay · recorded on Sepolia</span>
        {RUNS.length > 1 && <select className="run-select" value={runId} onChange={(e) => { setRunId(e.target.value); setI(0); }} aria-label="Recorded run">
          {RUNS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
        </select>}
        <div className="xright">
          <a href="/" className="small">
            Demo hub
          </a>
        </div>
      </header>

      <main className="shell">
        <div className="replay-head">
          <div>
            <p className="eyebrow">
              Step {i + 1} of {scenes.length}
              {scene.at && ` · ${new Date(scene.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC`}
            </p>
            <h1>{scene.title}</h1>
            <p className="lead">{scene.plain}</p>
          </div>
          <div className="replay-nav">
            <button className="btn btn-secondary" onClick={() => go(-1)} disabled={i === 0} aria-label="Previous step">
              ← Back
            </button>
            <button className="btn btn-primary" onClick={() => go(1)} disabled={last} aria-label="Next step">
              Next →
            </button>
          </div>
        </div>

        <div className="progress" aria-hidden>
          {scenes.map((s, k) => (
            <button key={s.id} className={k <= i ? "on" : ""} onClick={() => setI(k)} title={s.title} tabIndex={-1} />
          ))}
        </div>

        <div className="replay-grid">
          <section>
            <p className="eyebrow">What {exchange.customer.split(" ")[0]} sees</p>
            <CustomerMock screen={scene.customer} exchange={exchange.name} customer={exchange.customer} logo={exchange.logo} />
          </section>
          <section>
            <HoodCard scene={scene} run={RUN} exchange={exchange.name} />
          </section>
        </div>

        {scene.visibility && <VisibilityTable visibility={scene.visibility} exchange={exchange.name} />}

        {last && omitted.length > 0 && (
          <p className="small muted footnote">
            Not shown:{" "}
            {omitted.map((o) => (
              <span key={o.hash}>
                <a href={txUrl(o.hash)} target="_blank" rel="noreferrer" className="mono">{short(o.hash)}</a> — {o.reason}
              </span>
            ))}
          </p>
        )}
        <p className="footer">
          Norvane and Kestrel are fictional exchanges. Every transaction above is real, recorded on Sepolia with Zama SDK 3.9.2. Use ← → to
          navigate.
        </p>
      </main>
      </div>
    </>
  );
}

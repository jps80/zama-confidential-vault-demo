"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CustomerMock } from "@/components/replay/CustomerMock";
import { HoodCard } from "@/components/replay/HoodCard";
import { VisibilityTable } from "@/components/replay/VisibilityTable";
import { short, txUrl } from "@/lib/config";
import { buildReplay } from "@/lib/replay";
import type { RunFile } from "@/lib/run";
import recorded from "../../../data/run-2026-12-13.json";

const RUN = recorded as unknown as RunFile;

/**
 * Guided replay of the recorded Sepolia run (spec: demo-replay). No wallet, no chain reads:
 * every value and link comes from the committed run file. Arrow keys step through the scenes.
 */
export default function DemoPage() {
  const { scenes, omitted } = useMemo(() => buildReplay(RUN), []);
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
      <header className="xheader">
        <div className="xbrand">
          <span className="xlogo" aria-hidden>N</span>
          <span>Norvane</span>
        </div>
        <span className="replay-tag">Guided replay · recorded on Sepolia</span>
        <div className="xright">
          <a href="/" className="small">
            Open the live app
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
            <p className="eyebrow">What Alex sees</p>
            <CustomerMock screen={scene.customer} />
          </section>
          <section>
            <HoodCard scene={scene} run={RUN} />
          </section>
        </div>

        {scene.visibility && <VisibilityTable visibility={scene.visibility} />}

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
          Norvane Exchange is fictional. Every transaction above is real, recorded on Sepolia with Zama SDK 3.9.2. Use ← → to
          navigate.
        </p>
      </main>
    </>
  );
}

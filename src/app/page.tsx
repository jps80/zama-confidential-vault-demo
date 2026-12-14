"use client";

import { EXCHANGES } from "@/lib/exchanges";

/** Demo hub: not part of either exchange. Opens each exchange, its back-office, or the replay. */
export default function Hub() {
  return (
    <main className="hub">
      <div className="hub-inner">
        <p className="eyebrow">Zama Confidential Vaults · partner demo on Sepolia</p>
        <h1>Two exchanges, one confidential vault</h1>
        <p className="muted">
          Norvane and Kestrel are fictional exchanges offering their customers USDC yield through the same Zama
          confidential vault. Each one sees only its own positions.
        </p>
        <div className="hub-grid">
          {Object.values(EXCHANGES).map((ex) => (
            <div key={ex.id} className={`hub-card ${ex.theme}`}>
              <div className="xbrand"><span className="xlogo" aria-hidden>{ex.logo}</span><span>{ex.name}</span></div>
              <p className="small">{ex.tagline}</p>
              <div className="hub-links">
                <a className="btn btn-primary" href={`/${ex.id}`}>Customer app</a>
                <a className="btn btn-secondary" href={`/${ex.id}/admin`}>Back-office</a>
              </div>
            </div>
          ))}
        </div>
        <p className="small"><a href="/demo">Guided replay of a recorded run (no wallet needed) →</a></p>
      </div>
    </main>
  );
}

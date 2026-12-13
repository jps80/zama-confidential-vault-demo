"use client";

import type { Address } from "viem";
import type { useRecorder } from "@/lib/recorder";
import type { VaultDetails } from "@/lib/vault-details";
import { Explainer } from "./Explainer";
import { SubscribePanel } from "./SubscribePanel";

interface Props {
  details?: VaultDetails;
  detailsError?: Error;
  custody?: Address;
  custodyReady: boolean;
  recorder: ReturnType<typeof useRecorder>;
  onViewPosition: () => void;
}

/** Norvane Earn: the confidential vault as a product. No wallet or contract vocabulary. */
export function EarnView({ details, detailsError, custody, custodyReady, recorder, onViewPosition }: Props) {
  return (
    <div className="page">
      <section className="hero">
        <div>
          <p className="eyebrow">Norvane Earn</p>
          <h1>Earn on your stablecoins. Keep your position private.</h1>
          <p className="muted">
            Our first confidential product: on-chain yield where nobody outside Norvane can see how much you put in.
          </p>
        </div>
      </section>

      <section className="panel product">
        <div className="product-info">
          <div className="row-start">
            <span className="token-icon" aria-hidden>$</span>
            <div>
              <h2>Confidential USDC Vault</h2>
              <p className="muted small">USDC · Flexible · Powered by Zama</p>
            </div>
            <span className="badge badge-ok">New</span>
          </div>
          {detailsError && <p className="error">This product is temporarily unavailable.</p>}
          <dl className="terms">
            <div>
              <dt>Estimated APY</dt>
              <dd>— <span className="muted small">testnet</span></dd>
            </div>
            <div>
              <dt>Asset</dt>
              <dd>USDC</dd>
            </div>
            <div>
              <dt>Lock-up</dt>
              <dd>None</dd>
            </div>
            <div>
              <dt>Your amount on-chain</dt>
              <dd>Encrypted</dd>
            </div>
          </dl>
          <h4>Why it is private</h4>
          <ul className="bullets">
            <li>Your USDC is pooled with other subscribers and deposited into an on-chain yield vault.</li>
            <li>Amounts are encrypted with Zama&apos;s confidential technology: nobody outside Norvane can see how much you, or Norvane, put in.</li>
            <li>Only the total of each settlement batch is public. You receive vault shares in your Norvane account.</li>
          </ul>
          {details && <p className="muted small">Underlying vault: {details.name}</p>}
        </div>
        <div className="product-action">
          {details ? (
            <SubscribePanel details={details} custody={custody} custodyReady={custodyReady} recorder={recorder} onViewPosition={onViewPosition} />
          ) : (
            <p className="muted small">Loading…</p>
          )}
        </div>
      </section>

      <Explainer />
    </div>
  );
}

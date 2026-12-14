"use client";

import type { Address } from "viem";
import type { Exchange } from "@/lib/exchanges";
import type { useRecorder } from "@/lib/recorder";
import type { VaultDetails } from "@/lib/vault-details";
import { SubscribePanel } from "./SubscribePanel";

interface Props {
  ex: Exchange;
  details?: VaultDetails;
  detailsError?: Error;
  custody?: Address;
  custodyReady: boolean;
  recorder: ReturnType<typeof useRecorder>;
  onViewPosition: () => void;
}

/** The exchange's Earn page: one product, the confidential USDC vault. */
export function EarnView({ ex, details, detailsError, custody, custodyReady, recorder, onViewPosition }: Props) {
  return (
    <div className="page">
      <section className="earn-hero">
        <h1>{ex.name} Earn</h1>
        <p className="muted">Put idle stablecoins to work. Redeem anytime.</p>
      </section>

      <section className="panel product">
        <div className="product-info">
          <div className="row-start">
            <span className="token-icon" aria-hidden>$</span>
            <div>
              <h2>USDC Private Yield</h2>
              <p className="muted small">Flexible · Confidential · Powered by Zama</p>
            </div>
            <span className="badge badge-ok">New</span>
          </div>
          {detailsError && <p className="error">This product is temporarily unavailable.</p>}
          <dl className="terms">
            <div><dt>Est. APY</dt><dd>— <span className="muted small">testnet</span></dd></div>
            <div><dt>Asset</dt><dd>USDC</dd></div>
            <div><dt>Lock-up</dt><dd>None</dd></div>
            <div><dt>Your position on-chain</dt><dd>Private</dd></div>
          </dl>
          <ul className="bullets">
            <li>Earn on-chain yield from an audited lending vault.</li>
            <li>Your amount stays private: nobody outside {ex.name} can see it.</li>
            <li>Redeem anytime; redemptions settle in batches.</li>
          </ul>
        </div>
        <div className="product-action">
          {details ? (
            <SubscribePanel ex={ex} details={details} custody={custody} custodyReady={custodyReady} recorder={recorder} onViewPosition={onViewPosition} />
          ) : (
            <p className="muted small">Loading…</p>
          )}
        </div>
      </section>

      <section className="panel faq">
        <div className="panel-head"><h3>Frequently asked</h3></div>
        <details className="pad"><summary>Who can see how much I invested?</summary><p className="small muted">Only {ex.name}. On-chain, amounts are encrypted with Zama&apos;s confidential computing technology. Only the total of each settlement batch, across all participants, is public.</p></details>
        <details className="pad"><summary>When does my position start earning?</summary><p className="small muted">Subscriptions are grouped and settled in batches, usually within the hour.</p></details>
        <details className="pad"><summary>How do I get my money back?</summary><p className="small muted">Before settlement you can cancel at no cost. After settlement, redeem anytime from Assets; redemptions also settle in batches.</p></details>
      </section>
    </div>
  );
}

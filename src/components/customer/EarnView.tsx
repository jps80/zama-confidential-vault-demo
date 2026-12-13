"use client";

import { formatUnits, type Address } from "viem";
import { CUSTOMER, useLedger } from "@/lib/ledger";
import type { useRecorder } from "@/lib/recorder";
import type { VaultDetails } from "@/lib/vault-details";
import { Explainer } from "./Explainer";
import { Positions } from "./Positions";
import { SubscribePanel } from "./SubscribePanel";

interface Props {
  details?: VaultDetails;
  detailsError?: Error;
  custody?: Address;
  custodyReady: boolean;
  permitContracts: Address[];
  recorder: ReturnType<typeof useRecorder>;
}

/** The customer's Earn page at Norvane Exchange (spec: exchange-earn). No wallet vocabulary here. */
export function EarnView({ details, detailsError, custody, custodyReady, permitContracts, recorder }: Props) {
  const ledger = useLedger();
  const earning = ledger.positions
    .filter((p) => p.state === "pending" || p.state === "active" || p.state === "submitting")
    .reduce((sum, p) => sum + BigInt(p.amount), 0n);
  const dec = details?.asset.decimals ?? 6;

  return (
    <div className="page">
      <section className="hero">
        <div>
          <p className="eyebrow">Norvane Earn</p>
          <h1>Earn on your stablecoins. Keep your position private.</h1>
          <p className="muted">
            Confidential Vaults, powered by Zama: the same on-chain yield vaults, with your amount encrypted end to end.
          </p>
        </div>
        <div className="account-card">
          <p className="eyebrow">
            {CUSTOMER.name} · {CUSTOMER.id} <span className="sim-tag">Simulated account</span>
          </p>
          <div className="kpis">
            <div>
              <span className="muted small">Available</span>
              <b className="mono">{formatUnits(BigInt(ledger.usdc), dec)} USDC</b>
            </div>
            <div>
              <span className="muted small">In Earn</span>
              <b className="mono">{formatUnits(earning, dec)} USDC</b>
            </div>
          </div>
        </div>
      </section>

      <section className="panel product">
        <div className="product-info">
          <div className="row-start">
            <span className="token-icon" aria-hidden>
              $
            </span>
            <div>
              <h2>{details?.name ?? "Loading product…"}</h2>
              <p className="muted small">USDC · Confidential Vault · Powered by Zama</p>
            </div>
            <span className="badge badge-ok">Confidential</span>
          </div>
          {detailsError && <p className="error">Product unavailable: could not read the vault on-chain.</p>}
          <dl className="terms">
            <div>
              <dt>Estimated APY</dt>
              <dd>— <span className="muted small">(testnet: no yield)</span></dd>
            </div>
            <div>
              <dt>Subscribe</dt>
              <dd>Anytime</dd>
            </div>
            <div>
              <dt>Starts earning</dt>
              <dd>Next settlement batch</dd>
            </div>
            <div>
              <dt>Your amount on-chain</dt>
              <dd>Encrypted</dd>
            </div>
          </dl>
          <ul className="bullets">
            <li>Your USDC is pooled with other subscribers and deposited into an on-chain yield vault (ERC-4626).</li>
            <li>Nobody outside Norvane can see how much you, or Norvane, put in.</li>
            <li>You receive vault shares in your Norvane account once the batch settles.</li>
          </ul>
        </div>
        <div className="product-action">
          {details ? (
            <SubscribePanel details={details} custody={custody} custodyReady={custodyReady} recorder={recorder} />
          ) : (
            <p className="muted small">Loading…</p>
          )}
        </div>
      </section>

      {details && <Positions details={details} custody={custody} permitContracts={permitContracts} />}

      <Explainer />
    </div>
  );
}

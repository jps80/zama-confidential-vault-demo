"use client";

import { addressUrl, DEPOSIT_BATCHER, short } from "@/lib/config";
import { describeError } from "@/lib/errors";
import type { VaultDetails } from "@/lib/vault-details";

/** Live vault information from Sepolia, presented as a customer-facing strategy. */
export function VaultHeader({ details, error }: { details?: VaultDetails; error?: Error }) {
  if (error) {
    return (
      <section className="card">
        <p className="error">Could not load the vault from Sepolia: {describeError(error, "read failed")}</p>
      </section>
    );
  }
  if (!details) return <section className="card muted">Loading live vault information from Sepolia…</section>;

  return (
    <section className="card strategy-card">
      <div className="strategy-topline">
        <span className="strategy-icon">↗</span>
        <span className="strategy-category">STABLECOIN STRATEGY</span>
        <span className="live-chip"><span /> LIVE CONTRACT</span>
      </div>
      <h2>{details.name}</h2>
      <p className="strategy-description">
        Put your {details.asset.symbol} to work and receive confidential vault shares. Your individual position stays encrypted on-chain.
      </p>
      <div className="strategy-attributes">
        <div><span>Asset</span><b>{details.asset.symbol}</b></div>
        <div><span>Vault receipt</span><b>{details.share.symbol}</b></div>
        <div><span>Privacy</span><b>Encrypted balances</b></div>
      </div>
      <details className="contract-details">
        <summary>View on-chain contracts</summary>
        <dl className="addresses">
          <dt>Deposit batcher</dt>
          <dd><a href={addressUrl(DEPOSIT_BATCHER)} target="_blank" rel="noreferrer">{short(DEPOSIT_BATCHER)}</a></dd>
          <dt>{details.asset.symbol}</dt>
          <dd><a href={addressUrl(details.asset.address)} target="_blank" rel="noreferrer">{short(details.asset.address)}</a></dd>
          <dt>{details.share.symbol}</dt>
          <dd><a href={addressUrl(details.share.address)} target="_blank" rel="noreferrer">{short(details.share.address)}</a></dd>
          <dt>ERC-4626 vault</dt>
          <dd><a href={addressUrl(details.erc4626)} target="_blank" rel="noreferrer">{short(details.erc4626)}</a></dd>
        </dl>
      </details>
    </section>
  );
}

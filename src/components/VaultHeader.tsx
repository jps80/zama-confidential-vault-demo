"use client";

import { addressUrl, DEPOSIT_BATCHER, short } from "@/lib/config";
import { describeError } from "@/lib/errors";
import type { VaultDetails } from "@/lib/vault-details";

/** The vault as read from chain: works with no wallet connected. */
export function VaultHeader({ details, error }: { details?: VaultDetails; error?: Error }) {
  if (error) {
    return (
      <section className="card">
        <p className="error">
          Could not read the vault from its batcher {short(DEPOSIT_BATCHER)}:{" "}
          {describeError(error, "read failed")}
        </p>
      </section>
    );
  }
  if (!details) return <section className="card muted">Reading the vault from Sepolia…</section>;
  return (
    <section className="card vault-header">
      <p className="eyebrow">Stablecoin yield · confidential</p>
      <h2>{details.name}</h2>
      <p className="muted small">
        You deposit <b>{details.asset.symbol}</b> and receive vault shares as <b>{details.share.symbol}</b>.
        Both are confidential tokens: balances are encrypted on-chain.
      </p>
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
    </section>
  );
}

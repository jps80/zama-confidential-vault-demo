"use client";

import { useCallback } from "react";
import type { Address } from "viem";
import { BalanceRow } from "@/components/BalanceRow";
import { BatchList } from "@/components/BatchList";
import { ConnectBar } from "@/components/ConnectBar";
import { FundCard } from "@/components/FundCard";
import { addressUrl, DEPOSIT_BATCHER, short } from "@/lib/config";
import type { useRecorder } from "@/lib/recorder";
import { exportRun, useRun, type RunFile, type Step } from "@/lib/run";
import type { VaultDetails } from "@/lib/vault-details";
import { MomentsPanel } from "./MomentsPanel";

interface Props {
  details?: VaultDetails;
  custody?: Address;
  custodyReady: boolean;
  permitContracts: Address[];
  recorder: ReturnType<typeof useRecorder>;
  recordedRun: RunFile;
}

/** Norvane's operations console: the same subscription, seen from custody (spec: custody-operations). */
export function OpsView({ details, custody, custodyReady, permitContracts, recorder, recordedRun }: Props) {
  const liveRun = useRun(custody);
  const { recordOffChain } = recorder;
  const onPermitSigned = useCallback(() => recordOffChain("permit"), [recordOffChain]);
  const onRevealed = useCallback(
    (kind: Extract<Step["kind"], "reveal-asset" | "reveal-share">, value: string) => {
      if (!details) return;
      const token = kind === "reveal-asset" ? details.asset : details.share;
      recordOffChain(kind, { revealed: { label: `Omnibus ${token.symbol} balance`, value, symbol: token.symbol } });
    },
    [details, recordOffChain],
  );
  const useLive = Boolean(liveRun && liveRun.steps.some((s) => s.kind === "deposit"));

  return (
    <div className="page">
      <section className="signer-banner">
        <div>
          <p className="eyebrow">Custody signer · omnibus address</p>
          <p className="mono big">{custody ?? "Not connected"}</p>
          <p className="small muted">
            Demo: MetaMask · Production: your MPC/HSM custody. Every on-chain step the exchange takes is signed here;
            customers never sign.
          </p>
        </div>
        <ConnectBar />
      </section>

      <section className="caveats">
        <div>
          <b>Customer privacy lives in Norvane&apos;s ledger.</b>
          <p className="small">
            On-chain there is one omnibus address. Confidentiality hides the exchange&apos;s flows from the market; the
            split between customers stays in the exchange&apos;s books, as today.
          </p>
        </div>
        <div>
          <b>The batch total is public.</b>
          <p className="small">
            It must be decrypted to deposit into the vault. If Norvane is the only depositor in a batch, that total is
            Norvane&apos;s amount. Privacy comes from sharing the batch, and from netting subscriptions over time.
          </p>
        </div>
      </section>

      <div className="ops-grid">
        <div className="stack">
          {details && custody ? (
            <>
              <section className="panel pad stack">
                <div className="panel-head flush">
                  <div>
                    <p className="eyebrow">Reconcile</p>
                    <h3>Omnibus confidential balances</h3>
                  </div>
                </div>
                <BalanceRow label={`Liquidity (${details.asset.symbol})`} token={details.asset} account={custody} permitContracts={permitContracts} revealKind="reveal-asset" onPermitSigned={onPermitSigned} onRevealed={onRevealed} />
                <BalanceRow label={`Vault shares (${details.share.symbol})`} token={details.share} account={custody} permitContracts={permitContracts} revealKind="reveal-share" onPermitSigned={onPermitSigned} onRevealed={onRevealed} />
              </section>
              <FundCard details={details} account={custody} canWrite={custodyReady} recorder={recorder} />
              <BatchList details={details} account={custody} canWrite={custodyReady} permitContracts={permitContracts} recorder={recorder} />
              {liveRun && (
                <button className="btn btn-secondary btn-sm" onClick={() => exportRun(liveRun)}>
                  Export this run (run.json)
                </button>
              )}
            </>
          ) : (
            <section className="panel pad muted small">Connect the custody signer to prefund, reconcile and follow batches.</section>
          )}
          <section className="panel pad small">
            <p className="eyebrow">Contracts</p>
            <dl className="kv">
              <dt>Deposit batcher</dt>
              <dd><a className="mono" href={addressUrl(DEPOSIT_BATCHER)} target="_blank" rel="noreferrer">{short(DEPOSIT_BATCHER)}</a></dd>
              {details && (
                <>
                  <dt>{details.asset.symbol}</dt>
                  <dd><a className="mono" href={addressUrl(details.asset.address)} target="_blank" rel="noreferrer">{short(details.asset.address)}</a></dd>
                  <dt>{details.share.symbol}</dt>
                  <dd><a className="mono" href={addressUrl(details.share.address)} target="_blank" rel="noreferrer">{short(details.share.address)}</a></dd>
                  <dt>ERC-4626 vault</dt>
                  <dd><a className="mono" href={addressUrl(details.erc4626)} target="_blank" rel="noreferrer">{short(details.erc4626)}</a></dd>
                </>
              )}
            </dl>
          </section>
        </div>
        <MomentsPanel run={useLive ? liveRun : recordedRun} source={useLive ? "live" : "recorded"} />
      </div>
    </div>
  );
}

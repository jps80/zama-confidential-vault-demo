"use client";

import { useCallback } from "react";
import type { Address } from "viem";
import { BalanceRow } from "@/components/BalanceRow";
import { BatchList } from "@/components/BatchList";
import { ConnectBar } from "@/components/ConnectBar";
import { FundCard } from "@/components/FundCard";
import { OpenBatchInfo, OtherExchangePanel } from "@/components/OtherExchange";
import { isNorvane, short } from "@/lib/config";
import { resetLedger } from "@/lib/ledger";
import type { useRecorder } from "@/lib/recorder";
import { exportRun, useRun, type Step } from "@/lib/run";
import type { VaultDetails } from "@/lib/vault-details";

interface Props {
  details?: VaultDetails;
  custody?: Address;
  custodyReady: boolean;
  permitContracts: Address[];
  recorder: ReturnType<typeof useRecorder>;
  onClose: () => void;
}

/**
 * Presenter-only drawer (spec: exchange-earn, "Presenter demo settings"). Not part of the
 * customer product: MetaMask stands in for Norvane's omnibus custody signer here.
 */
export function DemoSettings({ details, custody, custodyReady, permitContracts, recorder, onClose }: Props) {
  const run = useRun(custody);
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

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()} aria-label="Demo settings">
        <div className="row">
          <h3>Demo settings</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <p className="small muted">
          Presenter only. MetaMask stands in for Norvane&apos;s omnibus custody signer (MPC/HSM in production).
        </p>

        <section className="card stack">
          <p className="eyebrow">Custody signer</p>
          <ConnectBar />
          {custody && (
            <p className="small">
              {isNorvane(custody) ? (
                <>Acting as <b>Norvane</b> custody: customer orders are placed from this account.</>
              ) : (
                <>Acting as <b>another exchange</b> ({short(custody)}). Switch MetaMask to Norvane&apos;s account to place customer orders.</>
              )}
            </p>
          )}
          {custody && isNorvane(custody) && <OpenBatchInfo />}
        </section>

        {details && custody && (
          <>
            <section className="card stack">
              <p className="eyebrow">Omnibus balances (reconcile)</p>
              <BalanceRow label={details.asset.symbol} token={details.asset} account={custody} permitContracts={permitContracts} revealKind="reveal-asset" onPermitSigned={onPermitSigned} onRevealed={onRevealed} />
              <BalanceRow label={details.share.symbol} token={details.share} account={custody} permitContracts={permitContracts} revealKind="reveal-share" onPermitSigned={onPermitSigned} onRevealed={onRevealed} />
            </section>
            <FundCard details={details} account={custody} canWrite={custodyReady} recorder={recorder} />
            {!isNorvane(custody) && <OtherExchangePanel details={details} account={custody} canWrite={custodyReady} recorder={recorder} />}
            <BatchList details={details} account={custody} canWrite={custodyReady} permitContracts={permitContracts} recorder={recorder} />
          </>
        )}

        <section className="card stack">
          <p className="eyebrow">Recording</p>
          <button className="btn btn-secondary btn-sm" disabled={!run} onClick={() => run && exportRun(run)}>
            Export run.json
          </button>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => confirm("Reset the demo customer to 1,000 USDC and no positions?") && resetLedger()}
          >
            Reset demo account
          </button>
        </section>
      </aside>
    </div>
  );
}

"use client";

import { useCallback, useMemo } from "react";
import { BalanceRow } from "@/components/BalanceRow";
import { BatchList } from "@/components/BatchList";
import { ConnectBar, useCanWrite } from "@/components/ConnectBar";
import { DepositCard } from "@/components/DepositCard";
import { FundCard } from "@/components/FundCard";
import { RunPanel } from "@/components/RunPanel";
import { VaultHeader } from "@/components/VaultHeader";
import { DEPOSIT_BATCHER, REDEEM_BATCHER } from "@/lib/config";
import { useRecorder } from "@/lib/recorder";
import type { Step } from "@/lib/run";
import { useVaultDetails } from "@/lib/vault-details";

export default function Home() {
  const { details, error } = useVaultDetails();
  const { canWrite, account } = useCanWrite();
  const recorder = useRecorder(details);
  const { recordOffChain } = recorder;

  // One permit for every contract the app decrypts from: tokens and batchers.
  const permitContracts = useMemo(
    () => (details ? [details.asset.address, details.share.address, DEPOSIT_BATCHER, REDEEM_BATCHER] : []),
    [details],
  );

  const onPermitSigned = useCallback(() => recordOffChain("permit"), [recordOffChain]);
  const onRevealed = useCallback(
    (kind: Extract<Step["kind"], "reveal-asset" | "reveal-share">, value: string) => {
      if (!details) return;
      const token = kind === "reveal-asset" ? details.asset : details.share;
      recordOffChain(kind, { revealed: { label: `Your ${token.symbol} balance`, value, symbol: token.symbol } });
    },
    [details, recordOffChain],
  );

  return (
    <main className="shell">
      <header className="topbar">
        <div className="brand">
          <span className="logo" aria-hidden>Q</span>
          <span>Quillow Wallet</span>
          <span className="mode-tag">Sepolia · live</span>
        </div>
        <ConnectBar />
      </header>
      <div className="layout">
        <section className="phone">
          <VaultHeader details={details} error={error} />
          {details && account && (
            <>
              <section className="card stack">
                <BalanceRow
                  label="Spendable (confidential)"
                  token={details.asset}
                  account={account}
                  permitContracts={permitContracts}
                  revealKind="reveal-asset"
                  onPermitSigned={onPermitSigned}
                  onRevealed={onRevealed}
                />
                <BalanceRow
                  label="Earning (vault shares)"
                  token={details.share}
                  account={account}
                  permitContracts={permitContracts}
                  revealKind="reveal-share"
                  onPermitSigned={onPermitSigned}
                  onRevealed={onRevealed}
                />
              </section>
              <FundCard details={details} account={account} canWrite={canWrite} recorder={recorder} />
              <DepositCard details={details} account={account} canWrite={canWrite} permitContracts={permitContracts} recorder={recorder} />
              <BatchList details={details} account={account} canWrite={canWrite} permitContracts={permitContracts} recorder={recorder} />
            </>
          )}
          {!account && <section className="card muted">Connect your wallet to fund, deposit and follow your batch.</section>}
        </section>
        <aside className="rail">
          <RunPanel account={account} />
        </aside>
      </div>
      <p className="footer">
        Quillow Wallet is fictional. Testnet only: no real funds, no real yield. Zama SDK 3.9.2 ·{" "}
        {process.env.NEXT_PUBLIC_COMMIT_SHA?.slice(0, 7) || "local"}
      </p>
    </main>
  );
}

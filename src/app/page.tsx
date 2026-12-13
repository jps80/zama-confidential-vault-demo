"use client";

import { useCallback, useMemo } from "react";
import { BalanceRow } from "@/components/BalanceRow";
import { BatchList } from "@/components/BatchList";
import { ConnectBar, useCanWrite } from "@/components/ConnectBar";
import { DepositCard } from "@/components/DepositCard";
import { FundCard } from "@/components/FundCard";
import { PrivacyCard } from "@/components/PrivacyCard";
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

  // One permit covers every contract the app decrypts from: tokens and batchers.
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
        <a className="brand" href="/" aria-label="Quillow home">
          <span className="logo" aria-hidden>Q</span>
          <span>quillow</span>
          <span className="brand-product">PRIVATE EARN</span>
        </a>
        <div className="topbar-right">
          <span className="network-indicator"><span className="network-dot" /> Sepolia testnet</span>
          <ConnectBar />
        </div>
      </header>

      <section className="welcome-row">
        <div>
          <p className="eyebrow">YOUR PRIVATE FINANCE</p>
          <h1>Make your money work.<br /><span>Keep your position private.</span></h1>
          <p className="welcome-copy">Deposit stablecoins into a yield vault without exposing your individual position on-chain.</p>
        </div>
        <div className="testnet-notice"><span aria-hidden>◇</span><span><b>Testnet experience</b><br />Demo assets only · No real funds or yield</span></div>
      </section>

      <div className="layout">
        <section className="product-column">
          <VaultHeader details={details} error={error} />

          {details && account && (
            <>
              <section className="card portfolio-card">
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">YOUR PRIVATE PORTFOLIO</p>
                    <h2>Balances only you can reveal</h2>
                  </div>
                  <span className="privacy-chip"><span aria-hidden>●</span> Encrypted</span>
                </div>
                <div className="portfolio-balances">
                  <BalanceRow
                    label="Available to deposit"
                    token={details.asset}
                    account={account}
                    permitContracts={permitContracts}
                    revealKind="reveal-asset"
                    onPermitSigned={onPermitSigned}
                    onRevealed={onRevealed}
                  />
                  <div className="balance-divider" />
                  <BalanceRow
                    label="Vault shares"
                    token={details.share}
                    account={account}
                    permitContracts={permitContracts}
                    revealKind="reveal-share"
                    onPermitSigned={onPermitSigned}
                    onRevealed={onRevealed}
                  />
                </div>
                <p className="portfolio-footnote">Your wallet requests permission before revealing your own balances. This is an off-chain signature, not a transaction.</p>
              </section>

              <section className="card action-card">
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">GET STARTED</p>
                    <h2>Put your stablecoins to work</h2>
                    <p className="muted small">Fund your test wallet once, then make a confidential deposit.</p>
                  </div>
                  <span className="step-count">01 — 02</span>
                </div>
                <details className="funding-setup">
                  <summary><span>01</span><span><b>Get test USDC</b><small>Sepolia setup · Public faucet and shield</small></span><span className="summary-action">Prepare wallet</span></summary>
                  <div className="funding-content">
                    <FundCard details={details} account={account} canWrite={canWrite} recorder={recorder} />
                  </div>
                </details>
                <div className="deposit-wrap">
                  <div className="deposit-step-label"><span>02</span><span>CONFIDENTIAL DEPOSIT</span></div>
                  <DepositCard details={details} account={account} canWrite={canWrite} permitContracts={permitContracts} recorder={recorder} />
                </div>
              </section>

              <BatchList details={details} account={account} canWrite={canWrite} permitContracts={permitContracts} recorder={recorder} />
            </>
          )}

          {!account && (
            <section className="card connect-prompt">
              <div className="connect-icon">Q</div>
              <h2>Your private portfolio starts here</h2>
              <p className="muted">Connect a wallet on Sepolia to view your confidential balances, prepare test USDC and deposit into the vault.</p>
              <span className="privacy-chip">Your keys stay in your wallet</span>
            </section>
          )}
        </section>

        <aside className="rail">
          <PrivacyCard />
          <RunPanel account={account} />
        </aside>
      </div>

      <footer className="footer">
        <span>Quillow is a fictional product concept built to demonstrate Zama's FHE technology.</span>
        <span>Sepolia · Zama SDK 3.9.2 · {process.env.NEXT_PUBLIC_COMMIT_SHA?.slice(0, 7) || "local"}</span>
      </footer>
    </main>
  );
}

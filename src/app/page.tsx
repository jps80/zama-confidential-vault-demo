"use client";

import { useEffect, useMemo, useState } from "react";
import { EarnView } from "@/components/customer/EarnView";
import { IntegrationView } from "@/components/integration/IntegrationView";
import { OpsView } from "@/components/ops/OpsView";
import { useCanWrite } from "@/components/ConnectBar";
import { DEPOSIT_BATCHER, REDEEM_BATCHER, short } from "@/lib/config";
import { CUSTOMER } from "@/lib/ledger";
import { useRecorder } from "@/lib/recorder";
import type { RunFile } from "@/lib/run";
import { useVaultDetails } from "@/lib/vault-details";
import recorded from "../../data/run-2026-12-13.json";

const RECORDED_RUN = recorded as unknown as RunFile;

type Tab = "customer" | "operations" | "integration";
const TABS: { id: Tab; label: string; hint: string }[] = [
  { id: "customer", label: "Customer app", hint: "What Norvane's customer sees" },
  { id: "operations", label: "Operations", hint: "Behind the scenes: custody and batches" },
  { id: "integration", label: "Integration", hint: "How the exchange builds it" },
];

export default function Home() {
  const [tab, setTab] = useState<Tab>("customer");
  const { details, error } = useVaultDetails();
  const { canWrite, account } = useCanWrite();
  const recorder = useRecorder(details);

  // Deep link: #operations / #integration, handy when recording the video.
  useEffect(() => {
    const sync = () => {
      const fromHash = window.location.hash.slice(1) as Tab;
      if (TABS.some((t) => t.id === fromHash)) setTab(fromHash);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const select = (t: Tab) => {
    setTab(t);
    history.replaceState(null, "", `#${t}`);
  };

  // One permit covers every contract the exchange decrypts from: tokens and batchers.
  const permitContracts = useMemo(
    () => (details ? [details.asset.address, details.share.address, DEPOSIT_BATCHER, REDEEM_BATCHER] : []),
    [details],
  );

  return (
    <>
      <header className="xheader">
        <div className="xbrand">
          <span className="xlogo" aria-hidden>N</span>
          <span>Norvane</span>
        </div>
        <nav className="xnav" aria-label="Exchange">
          <span>Markets</span>
          <span>Trade</span>
          <span className="active">Earn</span>
          <span>Assets</span>
        </nav>
        <div className="xright">
          <span className="net">Sepolia testnet</span>
          <span className="user">{CUSTOMER.name}</span>
        </div>
      </header>

      <div className="viewbar" role="tablist" aria-label="Demo views">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? "on" : ""} onClick={() => select(t.id)}>
            <b>{t.label}</b>
            <span>{t.hint}</span>
          </button>
        ))}
        <span className="viewbar-signer">
          Custody signer: {account ? <span className="mono">{short(account)}</span> : "offline"}
          {account && !canWrite && " (wrong network)"}
        </span>
      </div>

      <main className="shell">
        {tab === "customer" && (
          <EarnView details={details} detailsError={error} custody={account} custodyReady={canWrite} permitContracts={permitContracts} recorder={recorder} />
        )}
        {tab === "operations" && (
          <OpsView details={details} custody={account} custodyReady={canWrite} permitContracts={permitContracts} recorder={recorder} recordedRun={RECORDED_RUN} />
        )}
        {tab === "integration" && <IntegrationView recordedRun={RECORDED_RUN} />}
        <p className="footer">
          Norvane Exchange is fictional; customer balances are simulated. On-chain steps are real Sepolia transactions.
          Zama SDK 3.9.2 · {process.env.NEXT_PUBLIC_COMMIT_SHA?.slice(0, 7) || "local"}
        </p>
      </main>
    </>
  );
}

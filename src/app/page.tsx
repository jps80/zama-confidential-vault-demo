"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { AssetsView } from "@/components/customer/AssetsView";
import { EarnView } from "@/components/customer/EarnView";
import { DemoSettings } from "@/components/DemoSettings";
import { KeeperWatcher } from "@/components/KeeperWatcher";
import { useCanWrite } from "@/components/ConnectBar";
import { DEPOSIT_BATCHER, isNorvane, NORVANE_CUSTODY, REDEEM_BATCHER } from "@/lib/config";
import { CUSTOMER } from "@/lib/ledger";
import { useRecorder } from "@/lib/recorder";
import { useVaultDetails } from "@/lib/vault-details";

type Page = "earn" | "assets";

// The app's state (custody wallet, demo ledger, recorded run) only exists in the browser, so it
// renders on the client only. Rendering it on the server produced hydration mismatches.
const noop = () => () => {};
function useMounted() {
  return useSyncExternalStore(noop, () => true, () => false);
}

export default function Home() {
  return useMounted() ? <App /> : null;
}

function App() {
  const [page, setPage] = useState<Page>("earn");
  const [settings, setSettings] = useState(false);
  const { details, error } = useVaultDetails();
  const { canWrite, account } = useCanWrite();
  const recorder = useRecorder(details);
  // Customer orders are placed only from Norvane's custody; other accounts act as other exchanges.
  const custodyReady = canWrite && isNorvane(account);

  // #assets deep link, handy when recording.
  useEffect(() => {
    const sync = () => setPage(window.location.hash === "#assets" ? "assets" : "earn");
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const go = (p: Page) => {
    setPage(p);
    history.replaceState(null, "", p === "earn" ? "#" : "#assets");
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
        <nav className="xnav" aria-label="Main">
          <span className="disabled">Markets</span>
          <span className="disabled">Trade</span>
          <button className={page === "earn" ? "active" : ""} onClick={() => go("earn")}>Earn</button>
          <button className={page === "assets" ? "active" : ""} onClick={() => go("assets")}>Assets</button>
        </nav>
        <div className="xright">
          <span className="net">Demo account</span>
          <span className="avatar" aria-hidden>{CUSTOMER.name.split(" ").map((w) => w[0]).join("")}</span>
          <span className="user">{CUSTOMER.name}</span>
        </div>
      </header>

      <main className="shell">
        {page === "earn" ? (
          <EarnView details={details} detailsError={error} custody={account} custodyReady={custodyReady} recorder={recorder} onViewPosition={() => go("assets")} />
        ) : (
          <AssetsView details={details} custody={NORVANE_CUSTODY} permitContracts={permitContracts} />
        )}
      </main>

      <footer className="xfooter">
        <span>© Norvane Exchange (fictional). Demo on Sepolia testnet; customer balances are simulated, on-chain transactions are real.</span>
        <span className="footer-links">
          <a href="/demo">Guided replay</a>
          <button className="link-btn muted" onClick={() => setSettings(true)}>
            Demo settings
          </button>
        </span>
      </footer>

      {details && account && <KeeperWatcher details={details} custody={account} permitContracts={permitContracts} recorder={recorder} />}
      {settings && (
        <DemoSettings details={details} custody={account} custodyReady={canWrite} permitContracts={permitContracts} recorder={recorder} onClose={() => setSettings(false)} />
      )}
    </>
  );
}

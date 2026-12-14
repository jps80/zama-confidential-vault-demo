"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AssetsView } from "@/components/customer/AssetsView";
import { EarnView } from "@/components/customer/EarnView";
import { KeeperWatcher } from "@/components/KeeperWatcher";
import { exchangeFrom } from "@/lib/exchanges";
import { useExchange, useMounted } from "@/lib/use-exchange";

export default function ExchangePage() {
  const { exchange } = useParams<{ exchange: string }>();
  const ex = exchangeFrom(exchange);
  if (!useMounted()) return null;
  if (!ex) return <main className="shell"><p>Unknown exchange.</p><a href="/">Back</a></main>;
  return <CustomerApp key={ex.id} id={ex.id} />;
}

type Page = "earn" | "assets";

function CustomerApp({ id }: { id: "norvane" | "kestrel" }) {
  const ex = exchangeFrom(id)!;
  const ctx = useExchange(ex);
  const [page, setPage] = useState<Page>("earn");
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
  const initials = ex.customer.name.split(" ").map((w) => w[0]).join("");

  return (
    <div className={`exchange ${ex.theme}`}>
      <header className="xheader">
        <div className="xbrand"><span className="xlogo" aria-hidden>{ex.logo}</span><span>{ex.name}</span></div>
        <nav className="xnav" aria-label="Main">
          <span className="disabled">Buy crypto</span>
          <span className="disabled">Markets</span>
          <span className="disabled">Trade</span>
          <button className={page === "earn" ? "active" : ""} onClick={() => go("earn")}>Earn</button>
          <button className={page === "assets" ? "active" : ""} onClick={() => go("assets")}>Assets</button>
        </nav>
        <div className="xright">
          <span className="avatar" aria-hidden>{initials}</span>
          <span className="user">{ex.customer.name}</span>
        </div>
      </header>
      <main className="shell">
        {page === "earn" ? (
          <EarnView ex={ex} details={ctx.details} detailsError={ctx.detailsError} custody={ctx.custody} custodyReady={ctx.custodyReady} recorder={ctx.recorder} onViewPosition={() => go("assets")} />
        ) : (
          <AssetsView ex={ex} details={ctx.details} custody={ctx.custody} custodyReady={ctx.custodyReady} permitContracts={ctx.permitContracts} recorder={ctx.recorder} />
        )}
      </main>
      <footer className="xfooter">
        <span>© {ex.name} (fictional exchange) · Sepolia testnet demo · balances simulated, on-chain transactions real</span>
        <span className="footer-links">
          <span className={`sys ${ctx.custodyReady ? "on" : "off"}`} title={ctx.custodyReady ? "Custody signer connected" : "Connect this exchange's custody in the Staff portal"}>
            ● {ctx.custodyReady ? "All systems operational" : "Custody offline"}
          </span>
          <a href={`/${ex.id}/admin`} className="muted">Staff portal</a>
        </span>
      </footer>
      {ctx.details && ctx.isCustody && ctx.account && (
        <KeeperWatcher details={ctx.details} custody={ctx.account} permitContracts={ctx.permitContracts} recorder={ctx.recorder} />
      )}
    </div>
  );
}

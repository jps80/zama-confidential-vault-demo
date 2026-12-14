"use client";

import { useCallback } from "react";
import { useParams } from "next/navigation";
import { useConfidentialBalance, useHasPermit } from "@zama-fhe/react-sdk";
import { formatUnits, type PublicClient } from "viem";
import { Participants } from "@/components/admin/Participants";
import { Kpi, VaultPanel } from "@/components/admin/VaultPanel";
import { BalanceRow } from "@/components/BalanceRow";
import { BatchRow } from "@/components/BatchList";
import { ConnectBar } from "@/components/ConnectBar";
import { FundCard } from "@/components/FundCard";
import { KeeperWatcher } from "@/components/KeeperWatcher";
import { batchKey, useBatches } from "@/lib/batches";
import { short, txUrl } from "@/lib/config";
import { custodyOf, EXCHANGES, exchangeFrom, setCustody, type Exchange } from "@/lib/exchanges";
import { resetLedger, useLedger } from "@/lib/ledger";
import { exportRun, useRun, type Step } from "@/lib/run";
import { useExchange, useMounted } from "@/lib/use-exchange";

export default function AdminPage() {
  const { exchange } = useParams<{ exchange: string }>();
  const ex = exchangeFrom(exchange);
  if (!useMounted()) return null;
  if (!ex) return <main className="shell"><p>Unknown exchange.</p></main>;
  return <BackOffice key={ex.id} ex={ex} />;
}

const STEP_NAMES: Record<Step["kind"], string> = {
  mint: "Treasury mint (testnet)", shield: "Shield to cUSDC", permit: "Decryption permit signed", "reveal-asset": "cUSDC balance decrypted",
  deposit: "Joined deposit batch", redeem: "Joined redeem batch", dispatch: "Batch sent to vault", finalize: "Batch settled",
  claim: "Shares/assets delivered", quit: "Left batch (cancel)", "reveal-share": "cShare balance decrypted",
};

function BackOffice({ ex }: { ex: Exchange }) {
  const ctx = useExchange(ex);
  const { details, account, custody, isCustody, canWrite, recorder, permitContracts } = ctx;
  const ledger = useLedger(ex.id);
  const batches = useBatches(custody);
  const run = useRun(custody);
  const client = recorder.client as PublicClient | undefined;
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

  // Reconciliation: customer shares in the ledger vs the custody's decrypted on-chain share balance.
  const { data: hasPermit } = useHasPermit({ contractAddresses: permitContracts });
  const onChainShares = useConfidentialBalance(
    { address: details?.share.address ?? "0x0000000000000000000000000000000000000000", account: custody },
    { enabled: Boolean(details && custody && isCustody && hasPermit) },
  );
  const ledgerShares = ledger.positions
    .filter((p) => p.state === "active" || p.state === "redeeming")
    .reduce((s, p) => s + BigInt(p.shares ?? "0"), 0n);
  const sDec = details?.share.decimals ?? 6;
  const aDec = details?.asset.decimals ?? 6;

  return (
    <div className={`admin ${ex.theme}`}>
      <header className="aheader">
        <div className="xbrand"><span className="xlogo" aria-hidden>{ex.logo}</span><span>{ex.name}</span><span className="admin-tag">Back-office</span></div>
        <nav className="anav">
          <a href="#treasury">Treasury</a><a href="#vault">Vault</a><a href="#batches">Batches</a><a href="#customers">Customers</a><a href="#activity">Activity</a>
        </nav>
        <span className="muted small">Treasury desk · internal</span>
      </header>

      <main className="shell page">
        <section className="panel pad custody" id="custody">
          <div>
            <p className="eyebrow">Custody signer (omnibus address)</p>
            <p className="mono big">{custody ?? "Not configured"}</p>
            <p className="small muted">Signs every on-chain step for {ex.name}&apos;s customers. Demo: MetaMask · Production: MPC/HSM custody.</p>
            {account && !isCustody && (
              <p className="note">
                The connected account {short(account)} is not {ex.name}&apos;s custody.{" "}
                <button className="link-btn" onClick={() => setCustody(ex.id, account)}>Use it as {ex.name} custody</button>
              </p>
            )}
          </div>
          <ConnectBar />
        </section>

        <section id="treasury" className="admin-grid">
          <div className="panel pad stack">
            <p className="eyebrow">Treasury · confidential balances</p>
            {details && custody && isCustody ? (
              <>
                <BalanceRow label={`Liquidity (${details.asset.symbol})`} token={details.asset} account={custody} permitContracts={permitContracts} revealKind="reveal-asset" onPermitSigned={onPermitSigned} onRevealed={onRevealed} />
                <BalanceRow label={`Vault position (${details.share.symbol})`} token={details.share} account={custody} permitContracts={permitContracts} revealKind="reveal-share" onPermitSigned={onPermitSigned} onRevealed={onRevealed} />
                <p className="small muted">On-chain these balances are encrypted. Only {ex.name}&apos;s custody may decrypt them (Zama ACL), with one signed permit and no transaction.</p>
              </>
            ) : (
              <p className="small muted">Connect {ex.name}&apos;s custody signer to decrypt its balances.</p>
            )}
          </div>
          {details && custody && isCustody && <FundCard details={details} account={custody} canWrite={canWrite} recorder={recorder} />}
        </section>

        <section id="vault" className="panel">
          <div className="panel-head"><h3>Yield vault · public view</h3></div>
          <div className="pad">{details ? <VaultPanel details={details} /> : <p className="muted small">Loading…</p>}</div>
        </section>

        <section id="batches" className="panel">
          <div className="panel-head"><h3>Batches</h3><span className="small muted">Every participant is public. Only the amounts we own are readable by us.</span></div>
          {!custody || batches.length === 0 ? (
            <p className="muted small pad">No batch joined yet.</p>
          ) : (
            [...batches].reverse().map((b) => (
              <div key={batchKey(b)} className="batch-block">
                {details && (
                  <BatchRow batch={b} details={details} account={custody} canWrite={ctx.custodyReady} permitContracts={permitContracts} recorder={recorder} />
                )}
                <p className="small muted">{b.direction === "redeem" ? "Redeem batch" : "Deposit batch"} · participants</p>
                <Participants batch={b} custody={custody} client={client} permitContracts={permitContracts} decimals={b.direction === "redeem" ? sDec : aDec} />
              </div>
            ))
          )}
        </section>

        <section id="customers" className="panel">
          <div className="panel-head"><h3>Customers · internal ledger</h3><button className="btn btn-ghost btn-sm" onClick={() => confirm(`Reset ${ex.name}'s demo customer?`) && resetLedger(ex.id)}>Reset demo customer</button></div>
          <table className="table">
            <thead><tr><th>Customer</th><th className="num">Amount (USDC)</th><th className="num">Shares</th><th>Status</th><th>Batch</th></tr></thead>
            <tbody>
              {ledger.positions.length === 0 && <tr><td colSpan={5} className="muted">No positions.</td></tr>}
              {ledger.positions.map((p) => (
                <tr key={p.id}>
                  <td>{ex.customer.name} <span className="muted mono">{ex.customer.id}</span></td>
                  <td className="num mono">{formatUnits(BigInt(p.amount), aDec)}</td>
                  <td className="num mono">{p.shares ? formatUnits(BigInt(p.shares), sDec) : "—"}</td>
                  <td>{p.state}</td>
                  <td className="mono">{p.redeemBatch ? `redeem #${p.redeemBatch.batchId}` : p.batch ? `#${p.batch.batchId}` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="pad kpi-grid">
            <Kpi label="Shares owed to customers (ledger)" value={formatUnits(ledgerShares, sDec)} />
            <Kpi label="Shares held on-chain (decrypted)" value={typeof onChainShares.data === "bigint" ? formatUnits(onChainShares.data, sDec) : hasPermit ? "…" : "Unlock treasury"} />
            <p className="small muted kpi-note">Reconciliation: the on-chain figure can only be read by {ex.name}. A competitor reading the same contract sees an encrypted value.</p>
          </div>
        </section>

        <section id="activity" className="panel">
          <div className="panel-head"><h3>On-chain activity</h3>{run && <button className="btn btn-ghost btn-sm" onClick={() => exportRun(run, ex.id, Object.fromEntries(Object.values(EXCHANGES).flatMap((x) => { const c = custodyOf(x.id); return c ? [[c, x.name]] : []; })))}>Export run.json</button>}</div>
          <table className="table">
            <thead><tr><th>Time</th><th>Step</th><th>Signed by</th><th>Transaction</th></tr></thead>
            <tbody>
              {(!run || run.steps.length === 0) && <tr><td colSpan={4} className="muted">No activity recorded in this browser.</td></tr>}
              {[...(run?.steps ?? [])].reverse().map((s) => (
                <tr key={s.id}>
                  <td className="muted">{new Date(s.at).toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" })}</td>
                  <td>{STEP_NAMES[s.kind]}{s.batchId ? ` · #${s.batchId}` : ""}</td>
                  <td>{!s.onChain ? "Custody (off-chain signature)" : s.sentBy === "keeper" ? "Zama keeper" : "Custody"}</td>
                  <td>{s.txHash ? <a className="mono" href={txUrl(s.txHash)} target="_blank" rel="noreferrer">{short(s.txHash)}</a> : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </main>
      {details && isCustody && account && <KeeperWatcher details={details} custody={account} permitContracts={permitContracts} recorder={recorder} />}
    </div>
  );
}

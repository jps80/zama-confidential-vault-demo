import type { CustomerScreen } from "@/lib/replay";

const STAGES = ["Subscribed", "In batch", "Settled", "Active"];

/**
 * The Norvane screen as Alex saw it at this point of the recorded run. Static: same look as the
 * live app, but no ledger or chain reads (spec: demo-replay, design D3).
 */
export function CustomerMock({ screen }: { screen: CustomerScreen }) {
  return (
    <div className="mock">
      <div className="mock-bar">
        <span className="xlogo sm" aria-hidden>N</span>
        <b>Norvane</b>
        <span className="muted small">{screen.view === "earn" || screen.view === "processing" ? "Earn" : "Assets"}</span>
        <span className="mock-user">Alex Morgan</span>
      </div>

      {(screen.view === "earn" || screen.view === "processing") && (
        <div className="mock-body">
          <div className="row-start">
            <span className="token-icon" aria-hidden>$</span>
            <div>
              <b>Confidential USDC Vault</b>
              <p className="muted small">USDC · Flexible · Powered by Zama</p>
            </div>
          </div>
          <dl className="kv tight">
            <dt>Estimated APY</dt>
            <dd>— (testnet)</dd>
            <dt>Your amount on-chain</dt>
            <dd>Encrypted</dd>
          </dl>
          <div className="input-row">
            <input readOnly value={screen.amount ?? ""} placeholder="Amount" aria-label="Amount" />
            <span className="input-unit">USDC</span>
          </div>
          <button className="btn btn-primary btn-full" tabIndex={-1}>
            Subscribe
          </button>
          {screen.view === "processing" && (
            <div className="mock-modal">
              <div className="spinner" aria-hidden />
              <b>Processing your subscription</b>
              <p className="small muted">
                Norvane is placing your order on-chain from its custody. Your amount is encrypted before it leaves the exchange.
              </p>
            </div>
          )}
        </div>
      )}

      {screen.view === "position" && (
        <div className="mock-body">
          <div className="row">
            <b>Confidential USDC Vault</b>
            <span className={`status ${screen.status === "Active" ? "status-ok" : "status-wait"}`}>{screen.status}</span>
          </div>
          <p className="mono big">{screen.amount ?? "—"} USDC</p>
          <ol className="timeline">
            {STAGES.map((name, i) => (
              <li key={name} className={i < (screen.stage ?? 0) || (screen.status === "Active" && i === 3) ? "done" : i === screen.stage ? "now" : ""}>
                {name}
              </li>
            ))}
          </ol>
          <dl className="kv tight">
            <dt>Vault shares</dt>
            <dd className="mono">{screen.shares ?? "Allocated at settlement"}</dd>
          </dl>
          <div className="privacy">
            <p className="eyebrow">Privacy details</p>
            <ul>
              <li>Your amount is encrypted on-chain. Only Norvane can read it.</li>
              <li>Norvane placed your order from its custody, pooled with other customers.</li>
              <li>Only the total of each settlement batch is made public.</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

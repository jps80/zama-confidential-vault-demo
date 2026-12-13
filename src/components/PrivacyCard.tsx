"use client";

/** Customer-facing explanation of what is public, encrypted and privately decryptable. */
export function PrivacyCard() {
  return (
    <section className="card privacy-explainer">
      <div className="explainer-heading">
        <span className="explainer-icon">◈</span>
        <div>
          <p className="eyebrow">POWERED BY FULLY HOMOMORPHIC ENCRYPTION</p>
          <h2>Privacy you can verify</h2>
        </div>
      </div>
      <p className="muted small">The vault can process deposits without publishing each user's individual position.</p>

      <div className="privacy-comparison">
        <div className="privacy-state public-state">
          <div className="state-title"><span>◉</span> PUBLIC</div>
          <b>Initial token transfer</b>
          <p>The amount sent when shielding a regular ERC-20 token is visible on-chain.</p>
        </div>
        <div className="privacy-state encrypted-state">
          <div className="state-title"><span>▣</span> CONFIDENTIAL</div>
          <b>Individual deposit</b>
          <p>Your deposit amount and token balance remain encrypted on-chain.</p>
        </div>
      </div>

      <div className="explainer-flow">
        <div className="flow-item">
          <span className="flow-symbol">▦</span>
          <div><b>Encrypted deposits</b><p>Each user's amount is submitted as encrypted data.</p></div>
        </div>
        <div className="flow-connector" />
        <div className="flow-item">
          <span className="flow-symbol">∑</span>
          <div><b>Aggregate settlement</b><p>The batch total is made publicly decryptable so the vault can settle the batch.</p></div>
        </div>
        <div className="flow-connector" />
        <div className="flow-item">
          <span className="flow-symbol">◈</span>
          <div><b>Private balances</b><p>Each owner can privately decrypt their own balance and vault shares with a wallet signature.</p></div>
        </div>
      </div>

      <div className="explainer-footnote">
        <b>What this means:</b> the network can process the aggregate without making every depositor's individual amount public.
      </div>
    </section>
  );
}

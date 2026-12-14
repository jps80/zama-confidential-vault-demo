"use client";

import { useState } from "react";
import { useDeposit, useOpenBatches } from "@zama-fhe/react-sdk/vaults";
import { VaultJoinUnconfirmedError } from "@zama-fhe/sdk";
import { formatUnits, parseUnits, type Address, type PublicClient } from "viem";
import { VAULT } from "@/lib/config";
import type { Exchange } from "@/lib/exchanges";
import { recordJoin } from "@/lib/join";
import { failPosition, linkPosition, openPosition, useLedger } from "@/lib/ledger";
import type { useRecorder } from "@/lib/recorder";
import type { VaultDetails } from "@/lib/vault-details";

interface Props {
  ex: Exchange;
  details: VaultDetails;
  custody?: Address;
  custodyReady: boolean;
  recorder: ReturnType<typeof useRecorder>;
  onViewPosition: () => void;
}

type Phase = "idle" | "review" | "processing" | "submitted" | "delayed" | "failed";

export const fmtUsd = (v: bigint, d = 6, max = 2) =>
  Number(formatUnits(v, d)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: max });

/** Subscribe. The exchange places the order from its custody; the customer never signs. */
export function SubscribePanel({ ex, details, custody, custodyReady, recorder, onViewPosition }: Props) {
  const ledger = useLedger(ex.id);
  const [amount, setAmount] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const open = useOpenBatches(VAULT, "deposit");
  const paused = open.data ? open.data.length === 0 || open.data.some((b) => b.paused) : false;
  const deposit = useDeposit();
  const dec = details.asset.decimals;
  const available = BigInt(ledger.usdc);
  let parsed = 0n;
  try {
    parsed = amount ? parseUnits(amount, dec) : 0n;
  } catch {}

  const reason = !custodyReady || paused
    ? "Temporarily unavailable"
    : parsed === 0n
      ? "Enter an amount"
      : parsed > available
        ? "Insufficient balance"
        : null;

  const confirm = async () => {
    const positionId = openPosition(ex.id, parsed);
    setPhase("processing");
    try {
      const outcome = await deposit.mutateAsync({ vault: VAULT, amount: parsed });
      const { batch, blockNumber, txHash } = await recordJoin(recorder.client as PublicClient, recorder, custody!, outcome);
      linkPosition(ex.id, positionId, batch, blockNumber, txHash);
      setAmount("");
      setPhase("submitted");
    } catch (e) {
      if (e instanceof VaultJoinUnconfirmedError) return setPhase("delayed");
      failPosition(ex.id, positionId);
      setPhase("failed");
    }
  };

  return (
    <div className="subscribe">
      <div className="row">
        <span className="muted small">Amount</span>
        <span className="muted small">Available <span className="mono">{fmtUsd(available, dec)} USDC</span></span>
      </div>
      <div className="input-row">
        <input type="number" inputMode="decimal" step="any" min="0" placeholder="Minimum 1" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Amount to subscribe" />
        <button className="link-btn" onClick={() => setAmount(formatUnits(available, dec))}>Max</button>
        <span className="input-unit">USDC</span>
      </div>
      <dl className="kv tight">
        <dt>Est. APY</dt>
        <dd>— <span className="muted small">(testnet)</span></dd>
        <dt>Starts earning</dt>
        <dd>Next settlement, usually within the hour</dd>
        <dt>Redemption</dt>
        <dd>Anytime, settled in batches</dd>
      </dl>
      <button className="btn btn-primary btn-full" disabled={reason !== null} onClick={() => setPhase("review")}>
        {reason ?? "Subscribe"}
      </button>

      {phase === "review" && (
        <Modal title="Confirm subscription" onClose={() => setPhase("idle")}>
          <dl className="kv">
            <dt>Product</dt><dd>USDC Private Yield</dd>
            <dt>Amount</dt><dd className="mono">{fmtUsd(parsed, dec)} USDC</dd>
            <dt>Starts earning</dt><dd>After the next settlement</dd>
            <dt>Privacy</dt><dd>Your amount is never visible on-chain</dd>
          </dl>
          <div className="otp">
            <label className="small muted" htmlFor="otp">2FA code</label>
            <input id="otp" className="otp-input mono" defaultValue="482 913" aria-label="2FA code" />
          </div>
          <button className="btn btn-primary btn-full" onClick={() => void confirm()}>Confirm</button>
        </Modal>
      )}
      {phase === "processing" && (
        <Modal title="Processing your subscription">
          <div className="spinner" aria-hidden />
          <p className="small center">{ex.name} is placing your order. Your amount is encrypted before it leaves {ex.name}.</p>
        </Modal>
      )}
      {phase === "submitted" && (
        <Modal title="Subscription submitted" onClose={() => setPhase("idle")}>
          <p className="small">Your position is <b>pending</b> and starts earning after the next settlement.</p>
          <button className="btn btn-primary btn-full" onClick={() => { setPhase("idle"); onViewPosition(); }}>View position</button>
        </Modal>
      )}
      {phase === "delayed" && (
        <Modal title="Subscription received" onClose={() => setPhase("idle")}>
          <p className="small">Your order was placed; its confirmation is taking longer than usual. It will appear in Assets shortly.</p>
        </Modal>
      )}
      {phase === "failed" && (
        <Modal title="Subscription failed" onClose={() => setPhase("idle")}>
          <p className="small">The order could not be placed. You have not been charged.</p>
        </Modal>
      )}
    </div>
  );
}

export function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose?: () => void }) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal">
        <div className="row">
          <h3>{title}</h3>
          {onClose && <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">✕</button>}
        </div>
        {children}
      </div>
    </div>
  );
}

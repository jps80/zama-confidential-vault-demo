"use client";

import { useState } from "react";
import { useDeposit, useOpenBatches } from "@zama-fhe/react-sdk/vaults";
import { VaultJoinUnconfirmedError } from "@zama-fhe/sdk";
import { formatUnits, parseUnits, type Address, type PublicClient } from "viem";
import { VAULT } from "@/lib/config";
import { recordJoin } from "@/lib/join";
import { failPosition, linkPosition, openPosition, useLedger } from "@/lib/ledger";
import type { useRecorder } from "@/lib/recorder";
import type { VaultDetails } from "@/lib/vault-details";

interface Props {
  details: VaultDetails;
  custody: Address | undefined;
  custodyReady: boolean;
  recorder: ReturnType<typeof useRecorder>;
  onViewPosition: () => void;
}

type Phase =
  | { kind: "idle" }
  | { kind: "review" }
  | { kind: "processing" }
  | { kind: "submitted" }
  | { kind: "delayed" }
  | { kind: "failed" };

const fmt = (v: bigint, d: number) =>
  Number(formatUnits(v, d)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Subscribe to the product. The exchange places the order from its custody; the customer never signs. */
export function SubscribePanel({ details, custody, custodyReady, recorder, onViewPosition }: Props) {
  const ledger = useLedger();
  const [amount, setAmount] = useState("");
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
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
    ? "Subscriptions temporarily unavailable"
    : parsed === 0n
      ? "Enter an amount"
      : parsed > available
        ? "Insufficient balance"
        : null;

  const confirm = async () => {
    const positionId = openPosition(parsed);
    setPhase({ kind: "processing" });
    try {
      const outcome = await deposit.mutateAsync({ vault: VAULT, amount: parsed });
      const { batch, blockNumber, txHash } = await recordJoin(recorder.client as PublicClient, recorder, custody!, outcome);
      linkPosition(positionId, batch, blockNumber, txHash);
      setAmount("");
      setPhase({ kind: "submitted" });
    } catch (e) {
      if (e instanceof VaultJoinUnconfirmedError) {
        // Placed on-chain, but not confirmed: the debit stands and the order is never retried.
        setPhase({ kind: "delayed" });
        return;
      }
      failPosition(positionId);
      setPhase({ kind: "failed" });
    }
  };

  return (
    <div className="subscribe">
      <div className="row">
        <span className="muted small">Amount</span>
        <span className="muted small">
          Available <span className="mono">{fmt(available, dec)} USDC</span>
        </span>
      </div>
      <div className="input-row">
        <input
          type="number"
          inputMode="decimal"
          step="any"
          min="0"
          placeholder="Minimum 1"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          aria-label="Amount to subscribe"
        />
        <button className="link-btn" onClick={() => setAmount(formatUnits(available, dec))}>
          Max
        </button>
        <span className="input-unit">USDC</span>
      </div>
      <dl className="kv tight">
        <dt>Estimated APY</dt>
        <dd>— <span className="muted small">(testnet)</span></dd>
        <dt>Starts earning</dt>
        <dd>Next settlement, usually within the hour</dd>
        <dt>Redemption</dt>
        <dd>Flexible, settled in batches</dd>
      </dl>
      <button className="btn btn-primary btn-full" disabled={reason !== null} onClick={() => setPhase({ kind: "review" })}>
        {reason ?? "Subscribe"}
      </button>

      {phase.kind === "review" && (
        <Modal title="Confirm subscription" onClose={() => setPhase({ kind: "idle" })}>
          <dl className="kv">
            <dt>Product</dt>
            <dd>Confidential USDC Vault</dd>
            <dt>Amount</dt>
            <dd className="mono">{fmt(parsed, dec)} USDC</dd>
            <dt>Starts earning</dt>
            <dd>After the next settlement</dd>
            <dt>Privacy</dt>
            <dd>Your amount stays encrypted on-chain</dd>
          </dl>
          <p className="small muted">By confirming you agree to the Norvane Earn terms (demo).</p>
          <button className="btn btn-primary btn-full" onClick={() => void confirm()}>
            Confirm
          </button>
        </Modal>
      )}

      {phase.kind === "processing" && (
        <Modal title="Processing your subscription">
          <div className="spinner" aria-hidden />
          <p className="small center">
            Norvane is placing your order on-chain from its custody. Your amount is encrypted before it leaves the
            exchange.
          </p>
        </Modal>
      )}

      {phase.kind === "submitted" && (
        <Modal title="Subscription submitted" onClose={() => setPhase({ kind: "idle" })}>
          <p className="small">
            Your position is <b>pending</b> and starts earning once the next settlement completes.
          </p>
          <button className="btn btn-primary btn-full" onClick={() => { setPhase({ kind: "idle" }); onViewPosition(); }}>
            View position
          </button>
        </Modal>
      )}

      {phase.kind === "delayed" && (
        <Modal title="Subscription received" onClose={() => setPhase({ kind: "idle" })}>
          <p className="small">Your order was placed, but its confirmation is taking longer than usual. It will appear in Assets shortly.</p>
        </Modal>
      )}

      {phase.kind === "failed" && (
        <Modal title="Subscription failed" onClose={() => setPhase({ kind: "idle" })}>
          <p className="small">The order could not be placed. Your balance has not been charged. Please try again.</p>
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
          {onClose && (
            <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">
              ✕
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

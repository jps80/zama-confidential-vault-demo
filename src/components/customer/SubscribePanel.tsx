"use client";

import { useState } from "react";
import { useDeposit, useOpenBatches } from "@zama-fhe/react-sdk/vaults";
import { VaultJoinUnconfirmedError } from "@zama-fhe/sdk";
import { formatUnits, parseUnits, type Address, type PublicClient } from "viem";
import { short, txUrl, VAULT } from "@/lib/config";
import { describeError } from "@/lib/errors";
import { recordJoin } from "@/lib/join";
import { cancelPosition, linkPosition, openPosition, useLedger } from "@/lib/ledger";
import type { useRecorder } from "@/lib/recorder";
import type { VaultDetails } from "@/lib/vault-details";

interface Props {
  details: VaultDetails;
  custody: Address | undefined;
  custodyReady: boolean;
  recorder: ReturnType<typeof useRecorder>;
}

type Phase = { kind: "idle" } | { kind: "review" } | { kind: "custody"; positionId: string; submitted: boolean } | { kind: "done"; batchId: string } | { kind: "unconfirmed"; txHash: string };

/**
 * The customer subscribes; custody signs (spec: exchange-earn, custody-operations).
 * The customer never sees a wallet. The custody step is shown as an exchange approval,
 * because that is what the MetaMask prompt stands in for.
 */
export function SubscribePanel({ details, custody, custodyReady, recorder }: Props) {
  const ledger = useLedger();
  const [amount, setAmount] = useState("");
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [error, setError] = useState<string>();
  const open = useOpenBatches(VAULT, "deposit");
  const next = open.data?.[0];
  const paused = open.data ? open.data.length === 0 || open.data.some((b) => b.paused) : false;

  const available = BigInt(ledger.usdc);
  let parsed = 0n;
  try {
    parsed = amount ? parseUnits(amount, details.asset.decimals) : 0n;
  } catch {}

  const deposit = useDeposit();

  const reason = !custodyReady
    ? "Subscriptions paused: custody signer offline"
    : paused
      ? "This product takes no subscriptions now"
      : parsed === 0n
        ? "Enter an amount"
        : parsed > available
          ? "Insufficient balance"
          : null;

  const confirm = async () => {
    setError(undefined);
    const positionId = openPosition(parsed);
    setPhase({ kind: "custody", positionId, submitted: false });
    try {
      const outcome = await deposit.mutateAsync({
        vault: VAULT,
        amount: parsed,
        onJoinSubmitted: () => setPhase({ kind: "custody", positionId, submitted: true }),
      });
      const { batch, blockNumber } = await recordJoin(recorder.client as PublicClient, recorder, custody!, outcome);
      linkPosition(positionId, batch, blockNumber);
      setAmount("");
      setPhase({ kind: "done", batchId: batch.batchId.toString() });
    } catch (e) {
      if (e instanceof VaultJoinUnconfirmedError) {
        // Mined: the debit stands. Operations must look the batch up; never retry.
        setPhase({ kind: "unconfirmed", txHash: e.txHash });
        return;
      }
      cancelPosition(positionId);
      setError(describeError(e, "The subscription could not be placed"));
      setPhase({ kind: "idle" });
    }
  };

  return (
    <div className="subscribe">
      <div className="row">
        <span className="muted small">Available</span>
        <span className="mono">
          {formatUnits(available, details.asset.decimals)} USDC
        </span>
      </div>
      <div className="input-row">
        <input
          type="number"
          inputMode="decimal"
          step="any"
          min="0"
          placeholder="0.00"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          aria-label="Amount to subscribe"
        />
        <button className="link-btn" onClick={() => setAmount(formatUnits(available, details.asset.decimals))}>
          Max
        </button>
        <span className="input-unit">USDC</span>
      </div>
      <button className="btn btn-primary btn-full" disabled={reason !== null} onClick={() => setPhase({ kind: "review" })}>
        {reason ?? "Subscribe"}
      </button>
      {error && <p className="error">{error}</p>}
      {phase.kind === "done" && (
        <p className="success">Subscribed. Your position is pending until the next batch settles.</p>
      )}
      {phase.kind === "unconfirmed" && (
        <p className="note">
          Your subscription was submitted. Its confirmation is delayed; our team is checking it. (Operations:{" "}
          <a href={txUrl(phase.txHash)} target="_blank" rel="noreferrer">transaction</a>.)
        </p>
      )}

      {phase.kind === "review" && (
        <Modal title="Confirm subscription" onClose={() => setPhase({ kind: "idle" })}>
          <dl className="kv">
            <dt>Product</dt>
            <dd>{details.name}</dd>
            <dt>Amount</dt>
            <dd className="mono">{amount} USDC</dd>
            <dt>Starts earning</dt>
            <dd>
              After the next batch settles
              {next && <> (opens for settlement {new Date(Number(next.dispatchableAt) * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} at the earliest)</>}
            </dd>
            <dt>Privacy</dt>
            <dd>Your amount is never visible on-chain</dd>
          </dl>
          <button className="btn btn-primary btn-full" onClick={() => void confirm()}>
            Confirm
          </button>
        </Modal>
      )}

      {phase.kind === "custody" && (
        <Modal title="Norvane custody is approving this subscription">
          <p className="small">
            The exchange is placing your subscription on-chain from its omnibus custody address. The amount is encrypted
            before it leaves the exchange.
          </p>
          <div className="custody-box">
            <span className="badge badge-src">Behind the scenes</span>
            <p className="small mono">Custody signer {custody ? short(custody) : "—"}</p>
            <p className="small muted">
              Demo: the signature is approved in MetaMask. Production: the exchange&apos;s MPC/HSM custody signs.
            </p>
          </div>
          <p className="small">{phase.submitted ? "Submitted. Waiting for confirmation on-chain…" : "Waiting for custody approval…"}</p>
        </Modal>
      )}
    </div>
  );
}

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose?: () => void }) {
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

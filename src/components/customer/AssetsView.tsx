"use client";

import { useState } from "react";
import { useQuit, useRedeem } from "@zama-fhe/react-sdk/vaults";
import { VaultJoinUnconfirmedError } from "@zama-fhe/sdk";
import { getAddress, type Address, type PublicClient } from "viem";
import { chain, short, txUrl, VAULT } from "@/lib/config";
import { describeError } from "@/lib/errors";
import type { Exchange } from "@/lib/exchanges";
import { recordJoin } from "@/lib/join";
import { cancelPosition, linkRedeem, setPositionState, useLedger, type Position } from "@/lib/ledger";
import { STAGES, usePositionStatus } from "@/lib/position-status";
import type { useRecorder } from "@/lib/recorder";
import { useRun } from "@/lib/run";
import type { VaultDetails } from "@/lib/vault-details";
import { fmtUsd, Modal } from "./SubscribePanel";

interface Props {
  ex: Exchange;
  details?: VaultDetails;
  custody?: Address;
  custodyReady: boolean;
  permitContracts: Address[];
  recorder: ReturnType<typeof useRecorder>;
}

const LIVE: Position["state"][] = ["submitting", "pending", "active", "cancelling", "redeeming"];
const date = (iso: string) => new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

/** Assets: balances and Earn positions; a position opens its detail with cancel or redeem. */
export function AssetsView(props: Props) {
  const { ex, details } = props;
  const ledger = useLedger(ex.id);
  const [openId, setOpenId] = useState<string>();
  const dec = details?.asset.decimals ?? 6;
  const inEarn = ledger.positions.filter((p) => LIVE.includes(p.state)).reduce((s, p) => s + BigInt(p.amount), 0n);
  const opened = ledger.positions.find((p) => p.id === openId);

  return (
    <div className="page">
      <section className="assets-head">
        <div>
          <p className="eyebrow">Estimated balance</p>
          <p className="total mono">{fmtUsd(BigInt(ledger.usdc) + inEarn, dec)} USDC</p>
        </div>
        <div className="kpis">
          <div><span className="muted small">Spot</span><b className="mono">{fmtUsd(BigInt(ledger.usdc), dec)}</b></div>
          <div><span className="muted small">Earn</span><b className="mono">{fmtUsd(inEarn, dec)}</b></div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head"><h3>Earn positions</h3></div>
        {ledger.positions.length === 0 ? (
          <p className="muted small pad">You have no Earn positions yet.</p>
        ) : (
          <table className="table clickable">
            <thead>
              <tr><th>Product</th><th className="num">Amount</th><th className="num">Shares</th><th>Status</th><th>Date</th></tr>
            </thead>
            <tbody>
              {ledger.positions.map((p) => (
                <Row key={p.id} position={p} {...props} onOpen={() => setOpenId(p.id)} />
              ))}
            </tbody>
          </table>
        )}
      </section>

      {opened && <Detail position={opened} {...props} onClose={() => setOpenId(undefined)} />}
    </div>
  );
}

function Row({ ex, position, details, custody, permitContracts, onOpen }: Props & { position: Position; onOpen: () => void }) {
  const status = usePositionStatus(ex.id, position, custody, permitContracts);
  return (
    <tr onClick={onOpen} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && onOpen()}>
      <td>USDC Private Yield</td>
      <td className="num mono">{fmtUsd(BigInt(position.amount), details?.asset.decimals ?? 6)}</td>
      <td className="num mono">{position.shares ? fmtUsd(BigInt(position.shares), details?.share.decimals ?? 6, 6) : "—"}</td>
      <td><span className={`status status-${status.tone}`}>{status.label}</span></td>
      <td className="muted">{date(position.createdAt)}</td>
    </tr>
  );
}

function Detail({ ex, position, details, custody, custodyReady, permitContracts, recorder, onClose }: Props & { position: Position; onClose: () => void }) {
  const status = usePositionStatus(ex.id, position, custody, permitContracts);
  const ledger = useLedger(ex.id);
  const run = useRun(custody);
  const quit = useQuit();
  const redeem = useRedeem();
  const [error, setError] = useState<string>();
  const aDec = details?.asset.decimals ?? 6;
  const sDec = details?.share.decimals ?? 6;
  const txOf = (kind: string, batchId?: string, keeper = true) =>
    run?.steps.find((s) => s.kind === kind && s.batchId === batchId && s.txHash && (!keeper || s.sentBy === "keeper"))?.txHash;

  // Cancel: custody quits the batch. A quit returns the exchange's whole deposit in that batch,
  // so every pending order of this customer in the same batch is cancelled together.
  const cancel = async () => {
    if (!position.batch) return;
    setError(undefined);
    setPositionState(ex.id, position.id, "cancelling");
    try {
      const ref = { chainId: chain.id, batcher: getAddress(position.batch.batcher), batchId: BigInt(position.batch.batchId) };
      const result = await quit.mutateAsync(ref);
      await recorder.recordTx("quit", result.txHash, { batchId: position.batch.batchId });
      ledger.positions
        .filter((p) => p.batch?.batchId === position.batch!.batchId && (p.state === "pending" || p.state === "cancelling"))
        .forEach((p) => cancelPosition(ex.id, p.id));
    } catch (e) {
      setPositionState(ex.id, position.id, "pending");
      setError(describeError(e, "The cancellation could not be placed"));
    }
  };

  // Redeem: custody joins the vault's redeem batch with this position's shares, encrypted.
  const doRedeem = async () => {
    if (!position.shares) return;
    setError(undefined);
    try {
      const outcome = await redeem.mutateAsync({ vault: VAULT, amount: BigInt(position.shares) });
      const { batch, blockNumber, txHash } = await recordJoin(recorder.client as PublicClient, recorder, custody!, outcome, "redeem");
      linkRedeem(ex.id, position.id, batch, blockNumber, txHash);
    } catch (e) {
      if (e instanceof VaultJoinUnconfirmedError) return setError("Your redemption was placed; its confirmation is delayed.");
      setError(describeError(e, "The redemption could not be placed"));
    }
  };

  const busy = quit.isPending || redeem.isPending;
  return (
    <Modal title="USDC Private Yield" onClose={onClose}>
      <div className="row">
        <span className="mono big">{fmtUsd(BigInt(position.amount), aDec)} USDC</span>
        <span className={`status status-${status.tone}`}>{status.label}</span>
      </div>
      <ol className="timeline">
        {STAGES.map((name, i) => (
          <li key={name} className={i <= status.stage ? "done" : i === status.stage + 1 && position.state === "pending" ? "now" : ""}>{name}</li>
        ))}
      </ol>
      <dl className="kv">
        <dt>Subscribed</dt><dd>{date(position.createdAt)}</dd>
        {position.activeAt && (<><dt>Active since</dt><dd>{date(position.activeAt)}</dd></>)}
        <dt>Vault shares</dt><dd className="mono">{position.shares ? fmtUsd(BigInt(position.shares), sDec, 6) : "Allocated at settlement"}</dd>
        {position.returned && (<><dt>Redeemed for</dt><dd className="mono">{fmtUsd(BigInt(position.returned), aDec)} USDC</dd></>)}
      </dl>

      {status.canCancel && (
        <button className="btn btn-secondary btn-full" disabled={!custodyReady || busy} onClick={() => void cancel()}>
          {quit.isPending ? "Cancelling…" : "Cancel subscription"}
        </button>
      )}
      {position.state === "active" && (
        <button className="btn btn-primary btn-full" disabled={!custodyReady || busy} onClick={() => void doRedeem()}>
          {redeem.isPending ? "Placing redemption…" : "Redeem"}
        </button>
      )}
      {position.state === "redeeming" && <p className="small muted">Your redemption settles with the next redemption batch, usually within the hour.</p>}
      {error && <p className="error">{error}</p>}

      <div className="privacy">
        <p className="eyebrow">Privacy</p>
        <p className="small">Your amount is encrypted on-chain and only {ex.name} can read it. {ex.name} places orders from its own custody, pooled with other customers.</p>
        <div className="tx-links">
          {position.joinTx && <a href={txUrl(position.joinTx)} target="_blank" rel="noreferrer">Order <span className="mono">{short(position.joinTx)}</span></a>}
          {txOf("finalize", position.batch?.batchId) && <a href={txUrl(txOf("finalize", position.batch?.batchId)!)} target="_blank" rel="noreferrer">Settlement</a>}
          {position.redeemTx && <a href={txUrl(position.redeemTx)} target="_blank" rel="noreferrer">Redemption <span className="mono">{short(position.redeemTx)}</span></a>}
        </div>
      </div>
    </Modal>
  );
}

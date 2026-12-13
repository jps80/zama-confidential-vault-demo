"use client";

import { useState } from "react";
import { formatUnits, type Address } from "viem";
import { short, txUrl } from "@/lib/config";
import { CUSTOMER, useLedger, type Position } from "@/lib/ledger";
import { STAGES, usePositionStatus } from "@/lib/position-status";
import { useRun } from "@/lib/run";
import type { VaultDetails } from "@/lib/vault-details";
import { Modal } from "./SubscribePanel";

const fmt = (v: bigint, d: number, max = 2) =>
  Number(formatUnits(v, d)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: max });

interface Props {
  details?: VaultDetails;
  custody?: Address;
  permitContracts: Address[];
}

/** Assets: balance and Earn positions. A position opens its detail with Privacy details. */
export function AssetsView({ details, custody, permitContracts }: Props) {
  const ledger = useLedger();
  const [openId, setOpenId] = useState<string>();
  const dec = details?.asset.decimals ?? 6;
  const live = ledger.positions.filter((p) => p.state !== "failed" && p.state !== "returned");
  const inEarn = live.reduce((s, p) => s + BigInt(p.amount), 0n);
  const opened = ledger.positions.find((p) => p.id === openId);

  return (
    <div className="page">
      <section className="assets-head">
        <div>
          <p className="eyebrow">Total balance · {CUSTOMER.name}</p>
          <p className="total mono">{fmt(BigInt(ledger.usdc) + inEarn, dec)} USDC</p>
        </div>
        <div className="kpis">
          <div>
            <span className="muted small">Spot</span>
            <b className="mono">{fmt(BigInt(ledger.usdc), dec)} USDC</b>
          </div>
          <div>
            <span className="muted small">Earn</span>
            <b className="mono">{fmt(inEarn, dec)} USDC</b>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h3>Earn positions</h3>
        </div>
        {ledger.positions.length === 0 ? (
          <p className="muted small pad">You have no Earn positions yet.</p>
        ) : (
          <table className="table clickable">
            <thead>
              <tr>
                <th>Product</th>
                <th className="num">Amount</th>
                <th className="num">Vault shares</th>
                <th>Status</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {ledger.positions.map((p) => (
                <PositionRow key={p.id} position={p} details={details} custody={custody} permitContracts={permitContracts} onOpen={() => setOpenId(p.id)} />
              ))}
            </tbody>
          </table>
        )}
      </section>

      {opened && (
        <PositionDetail position={opened} details={details} custody={custody} permitContracts={permitContracts} onClose={() => setOpenId(undefined)} />
      )}
    </div>
  );
}

function PositionRow({ position, details, custody, permitContracts, onOpen }: { position: Position; details?: VaultDetails; custody?: Address; permitContracts: Address[]; onOpen: () => void }) {
  const status = usePositionStatus(position, custody, permitContracts);
  const dec = details?.asset.decimals ?? 6;
  return (
    <tr onClick={onOpen} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && onOpen()}>
      <td>Confidential USDC Vault</td>
      <td className="num mono">{fmt(BigInt(position.amount), dec)} USDC</td>
      <td className="num mono">{position.shares ? fmt(BigInt(position.shares), details?.share.decimals ?? 6, 6) : "—"}</td>
      <td>
        <span className={`status status-${status.tone}`}>{status.label}</span>
      </td>
      <td className="muted">{new Date(position.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</td>
    </tr>
  );
}

function PositionDetail({ position, details, custody, permitContracts, onClose }: { position: Position; details?: VaultDetails; custody?: Address; permitContracts: Address[]; onClose: () => void }) {
  const assetDec = details?.asset.decimals ?? 6;
  const shareDec = details?.share.decimals ?? 6;
  const status = usePositionStatus(position, custody, permitContracts);
  const run = useRun(custody);
  const settleTx = run?.steps.find((s) => s.kind === "finalize" && s.batchId === position.batch?.batchId && s.txHash)?.txHash;
  const deliverTx = run?.steps.find((s) => s.kind === "claim" && s.sentBy === "keeper" && s.batchId === position.batch?.batchId && s.txHash)?.txHash;

  return (
    <Modal title="Confidential USDC Vault" onClose={onClose}>
      <div className="row">
        <span className="mono big">{fmt(BigInt(position.amount), assetDec)} USDC</span>
        <span className={`status status-${status.tone}`}>{status.label}</span>
      </div>
      <ol className="timeline">
        {STAGES.map((name, i) => (
          <li key={name} className={i <= status.stage ? "done" : i === status.stage + 1 && position.state === "pending" ? "now" : ""}>
            {name}
          </li>
        ))}
      </ol>
      <dl className="kv">
        <dt>Subscribed</dt>
        <dd>{new Date(position.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</dd>
        {position.activeAt && (
          <>
            <dt>Active since</dt>
            <dd>{new Date(position.activeAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</dd>
          </>
        )}
        <dt>Vault shares</dt>
        <dd className="mono">{position.shares ? fmt(BigInt(position.shares), shareDec, 6) : "Allocated at settlement"}</dd>
        {position.batch && (
          <>
            <dt>Settlement batch</dt>
            <dd className="mono">#{position.batch.batchId}</dd>
          </>
        )}
      </dl>

      <div className="privacy">
        <p className="eyebrow">Privacy details</p>
        <ul>
          <li>Your amount is encrypted on-chain. Only Norvane can read it.</li>
          <li>Norvane placed your order from its custody, pooled with other customers. Your name and address never appear on-chain.</li>
          <li>Only the total of each settlement batch, across all subscribers, is made public.</li>
        </ul>
        <div className="tx-links">
          {position.joinTx && (
            <a href={txUrl(position.joinTx)} target="_blank" rel="noreferrer">
              Order transaction <span className="mono">{short(position.joinTx)}</span>
            </a>
          )}
          {settleTx && (
            <a href={txUrl(settleTx)} target="_blank" rel="noreferrer">
              Settlement <span className="mono">{short(settleTx)}</span>
            </a>
          )}
          {deliverTx && (
            <a href={txUrl(deliverTx)} target="_blank" rel="noreferrer">
              Shares delivered <span className="mono">{short(deliverTx)}</span>
            </a>
          )}
        </div>
      </div>
    </Modal>
  );
}

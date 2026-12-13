"use client";

import { useEffect } from "react";
import { formatUnits, getAddress, type Address } from "viem";
import { chain } from "@/lib/config";
import { activatePosition, returnPosition, useLedger, type Position } from "@/lib/ledger";
import { sharesFor, useBatchProgress } from "@/lib/progress";
import type { VaultDetails } from "@/lib/vault-details";

/** The customer's Earn positions. Status follows the real batch; balances are the exchange's books. */
export function Positions({ details, custody, permitContracts }: { details: VaultDetails; custody?: Address; permitContracts: Address[] }) {
  const { positions } = useLedger();
  return (
    <section className="panel">
      <div className="panel-head">
        <h3>My Earn positions</h3>
      </div>
      {positions.length === 0 ? (
        <p className="muted small pad">No positions yet.</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Product</th>
              <th className="num">Amount</th>
              <th>Status</th>
              <th className="num">Vault shares</th>
              <th>Subscribed</th>
            </tr>
          </thead>
          <tbody>
            {positions.map((p) =>
              p.batch && p.state === "pending" ? (
                <TrackedRow key={p.id} position={p} details={details} custody={custody} permitContracts={permitContracts} />
              ) : (
                <Row key={p.id} position={p} details={details} status={STATUS[p.state]} />
              ),
            )}
          </tbody>
        </table>
      )}
    </section>
  );
}

const STATUS: Record<Position["state"], { text: string; tone: string }> = {
  submitting: { text: "Submitting", tone: "wait" },
  pending: { text: "Pending batch", tone: "wait" },
  active: { text: "Active", tone: "ok" },
  returned: { text: "Returned", tone: "muted" },
};

function Row({ position, details, status }: { position: Position; details: VaultDetails; status: { text: string; tone: string } }) {
  return (
    <tr>
      <td>{details.name}</td>
      <td className="num mono">{formatUnits(BigInt(position.amount), details.asset.decimals)} USDC</td>
      <td>
        <span className={`status status-${status.tone}`}>{status.text}</span>
      </td>
      <td className="num mono">{position.shares ? formatUnits(BigInt(position.shares), details.share.decimals) : "—"}</td>
      <td className="muted">{new Date(position.createdAt).toLocaleString([], { dateStyle: "short", timeStyle: "short" })}</td>
    </tr>
  );
}

/** A pending position: its status comes from the omnibus batch on-chain. */
function TrackedRow({ position, details, custody, permitContracts }: { position: Position; details: VaultDetails; custody?: Address; permitContracts: Address[] }) {
  const ref = {
    chainId: chain.id,
    batcher: getAddress(position.batch!.batcher),
    batchId: BigInt(position.batch!.batchId),
    joinedBlock: position.batch!.joinedBlock,
  };
  const { read, paidOut } = useBatchProgress(ref, custody, permitContracts);
  const batch = read.data;

  useEffect(() => {
    if (!batch || !paidOut) return;
    if (batch.state === "finalized") activatePosition(position.id, sharesFor(BigInt(position.amount), batch.exchangeRate));
    if (batch.state === "canceled") returnPosition(position.id);
  }, [batch, paidOut, position.id, position.amount]);

  const status =
    batch?.state === "dispatched"
      ? { text: "Settling", tone: "wait" }
      : batch?.state === "finalized"
        ? { text: "Settled · delivering", tone: "wait" }
        : { text: `Pending batch`, tone: "wait" };
  return <Row position={position} details={details} status={status} />;
}

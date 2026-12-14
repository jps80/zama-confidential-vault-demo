"use client";

import { useEffect, useState } from "react";
import { useDeposit, useOpenBatches } from "@zama-fhe/react-sdk/vaults";
import { VaultJoinUnconfirmedError } from "@zama-fhe/sdk";
import { parseUnits, type Address, type PublicClient } from "viem";
import { short, txUrl, VAULT } from "@/lib/config";
import { describeError } from "@/lib/errors";
import { recordJoin } from "@/lib/join";
import { getLabels, setLabel } from "@/lib/labels";
import type { useRecorder } from "@/lib/recorder";
import type { VaultDetails } from "@/lib/vault-details";

/** The open deposit batch and when it can close: used to land several exchanges in one batch. */
export function OpenBatchInfo() {
  const open = useOpenBatches(VAULT, "deposit");
  const next = open.data?.[0];
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const id = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(id);
  }, []);
  if (!next) return <p className="small muted">Reading the open batch…</p>;
  const left = Number(next.dispatchableAt) - now;
  return (
    <p className="small">
      Open batch <b className="mono">#{next.batchId.toString()}</b> ·{" "}
      {left > 0 ? (
        <>can close in <b>{Math.floor(left / 60)}m {left % 60}s</b> at the earliest</>
      ) : (
        <>can close now (waiting for the keeper)</>
      )}
      . Join from every exchange before it closes.
    </p>
  );
}

interface Props {
  details: VaultDetails;
  account: Address;
  canWrite: boolean;
  recorder: ReturnType<typeof useRecorder>;
}

/**
 * Presenter tool (spec: multi-exchange): with another MetaMask account, join the same batch as
 * a second fictional exchange, so the replay can show several participants, each private.
 */
export function OtherExchangePanel({ details, account, canWrite, recorder }: Props) {
  const [name, setName] = useState(() => getLabels()[account] ?? "Kestrel Exchange");
  const [amount, setAmount] = useState("");
  const [result, setResult] = useState<{ batchId: string; txHash: string }>();
  const [error, setError] = useState<string>();
  const deposit = useDeposit();

  let parsed = 0n;
  try {
    parsed = amount ? parseUnits(amount, details.asset.decimals) : 0n;
  } catch {}

  const join = async () => {
    setError(undefined);
    setResult(undefined);
    setLabel(account, name);
    try {
      const outcome = await deposit.mutateAsync({ vault: VAULT, amount: parsed });
      const { batch, txHash } = await recordJoin(recorder.client as PublicClient, recorder, account, outcome);
      setResult({ batchId: batch.batchId.toString(), txHash });
      setAmount("");
    } catch (e) {
      if (e instanceof VaultJoinUnconfirmedError) {
        setError(`Mined but not confirmed: check ${e.txHash} before retrying.`);
        return;
      }
      setError(describeError(e, "Join failed"));
    }
  };

  return (
    <section className="card stack">
      <p className="eyebrow">Another exchange in the same batch</p>
      <p className="small muted">
        Connected account {short(account)} is not Norvane&apos;s custody. It acts as another exchange: prefund it
        above, then join the open batch with an encrypted amount.
      </p>
      <OpenBatchInfo />
      <label className="small muted" htmlFor="xname">Exchange name (shown in the replay)</label>
      <div className="input-row">
        <input id="xname" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="input-row">
        <input type="number" min="0" step="any" placeholder="Amount" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Amount to join" />
        <span className="input-unit">{details.asset.symbol}</span>
      </div>
      <button className="btn btn-primary btn-sm" disabled={!canWrite || parsed === 0n || deposit.isPending} onClick={() => void join()}>
        {deposit.isPending ? "Joining…" : `Join batch as ${name || "another exchange"}`}
      </button>
      {result && (
        <p className="success">
          {name} joined batch #{result.batchId} ·{" "}
          <a href={txUrl(result.txHash)} target="_blank" rel="noreferrer">transaction</a>
        </p>
      )}
      {error && <p className="error">{error}</p>}
    </section>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { useDecryptValues, useHasPermit } from "@zama-fhe/react-sdk";
import { useBatch, useClaim, useDispatch, useFinalize, useQuit } from "@zama-fhe/react-sdk/vaults";
import type { TransactionResult } from "@zama-fhe/sdk";
import type { Batch } from "@zama-fhe/sdk/vaults";
import { useQuery } from "@tanstack/react-query";
import { formatUnits, type Address, type PublicClient } from "viem";
import { describeError } from "@/lib/errors";
import { batchKey, useBatches, type StoredBatch } from "@/lib/batches";
import { discoverBatchSteps } from "@/lib/keeper";
import type { useRecorder } from "@/lib/recorder";
import type { Step } from "@/lib/run";
import { BATCHER_ABI, type VaultDetails } from "@/lib/vault-details";

// A keeper normally settles a dispatched batch. After this long, offer to settle it ourselves.
const FINALIZE_AFTER_SECONDS = 15 * 60;

interface Props {
  details: VaultDetails;
  account: Address;
  canWrite: boolean;
  permitContracts: Address[];
  recorder: ReturnType<typeof useRecorder>;
}

/** Step 3: follow each batch you joined, from queued to paid out. */
export function BatchList(props: Props) {
  const batches = useBatches(props.account);
  return (
    <section className="card stack">
      <div>
        <p className="eyebrow">Step 3 · Wait for the batch</p>
        <h3>Your deposits</h3>
      </div>
      {batches.length === 0 ? (
        <p className="muted small">Nothing yet. Deposits appear here as soon as they are queued.</p>
      ) : (
        batches.map((batch) => <BatchRow key={batchKey(batch)} batch={batch} {...props} />)
      )}
    </section>
  );
}

const STAGES = ["Queued", "Sent to the vault", "Settled", "Shares in your wallet"] as const;

function BatchRow({ batch, details, account, canWrite, permitContracts, recorder }: Props & { batch: StoredBatch }) {
  const client = recorder.client as PublicClient | undefined;
  const now = useWallClock();
  const { data, error, dataUpdatedAt, refetch } = useBatch(batch, { account });
  const remaining = useRemainingDeposit(batch, data?.deposit, permitContracts);
  // A keeper claim pays out without the app. Its Claimed event is the reliable signal: the
  // decrypted deposit can lag behind, and offering "claim" then sends a redundant transaction
  // (it happened in the recorded run).
  const claimed = useQuery({
    queryKey: ["claimed", batchKey(batch), account],
    queryFn: async () =>
      (
        await client!.getContractEvents({
          address: batch.batcher,
          abi: BATCHER_ABI,
          eventName: "Claimed",
          args: { batchId: batch.batchId, account },
          fromBlock: BigInt(batch.joinedBlock || "0"),
        })
      ).length > 0,
    enabled: Boolean(client) && data?.state === "finalized",
    refetchInterval: (q) => (q.state.data ? false : 15_000),
  });
  const paidOut =
    (data?.state === "finalized" && claimed.data === true) ||
    (remaining === 0n && (data?.state === "finalized" || data?.state === "canceled"));

  // Record txs sent by the keeper (or anyone) whenever the batch moves on. recordTx dedupes.
  const seen = useRef<string>("");
  const [discoverError, setDiscoverError] = useState<string>();
  useEffect(() => {
    if (!data || !client) return;
    const stamp = `${data.state}:${paidOut}`;
    if (data.state === "pending" || seen.current === stamp) return;
    seen.current = stamp;
    discoverBatchSteps(client, recorder, batch, account, details).catch((e) =>
      setDiscoverError(describeError(e, "Could not read the batch's events")),
    );
  }, [data, client, recorder, batch, account, details, paidOut]);

  // Fallback actions, recorded as sent by the user.
  const sent = (kind: Step["kind"]) => ({
    onSuccess: (result: TransactionResult) => {
      void recorder.recordTx(kind, result.txHash, { batchId: batch.batchId.toString() });
      void refetch();
    },
  });
  const dispatch = useDispatch(sent("dispatch"));
  const finalize = useFinalize(sent("finalize"));
  const claim = useClaim(sent("claim"));
  const quit = useQuit(sent("quit"));
  const busy = dispatch.isPending || finalize.isPending || claim.isPending || quit.isPending;
  const actionError = dispatch.error ?? finalize.error ?? claim.error ?? quit.error;

  if (!data) {
    return <p className="muted small">Batch #{batch.batchId.toString()}: {error ? describeError(error, "read failed") : "loading…"}</p>;
  }

  // Chain time: the read's block time plus wall time since the read, so a skewed clock does not matter.
  const chainNow = Number(data.observedAt) + Math.max(0, now - Math.floor(dataUpdatedAt / 1000));
  const stage = paidOut ? 4 : data.state === "finalized" ? 2 : data.state === "dispatched" ? 1 : 0;
  const { label, action } = describe(data, chainNow, paidOut, details, claimed.isPending);

  const run = (what: NonNullable<typeof action>["kind"]) => {
    if (what === "dispatch") dispatch.mutate({ chainId: batch.chainId, batcher: batch.batcher });
    if (what === "finalize") finalize.mutate(batch);
    if (what === "claim") claim.mutate({ ...batch, account });
    if (what === "quit") quit.mutate(batch);
  };

  return (
    <div className="stack">
      <div className="row">
        <b>Batch #{batch.batchId.toString()}</b>
        {remaining !== undefined && !paidOut && (
          <span className="muted small">
            Your deposit: {formatUnits(remaining, details.asset.decimals)} {details.asset.symbol}
          </span>
        )}
      </div>
      <ol className="steps">
        {STAGES.map((name, i) => (
          <li key={name}>
            <span className={`dot ${i < stage || (paidOut && i === 3) ? "done" : i === stage ? "now" : ""}`} />
            <span>{name}</span>
          </li>
        ))}
      </ol>
      <p className="small">{label}</p>
      {action && (
        <button className="btn btn-sm btn-secondary" disabled={!canWrite || busy} onClick={() => run(action.kind)}>
          {busy ? "Sending…" : action.label}
        </button>
      )}
      {action?.fallback && (
        <p className="muted small">
          Normally the keeper does this. Anyone may send it, so you can push the batch yourself if it is late.
        </p>
      )}
      {actionError && <p className="error">{describeError(actionError, "Transaction failed")}</p>}
      {discoverError && <p className="error">{discoverError}</p>}
    </div>
  );
}

type Action = { kind: "dispatch" | "finalize" | "claim" | "quit"; label: string; fallback: boolean };

/** What to show and offer in each state. Exhaustive: TypeScript flags a missing state. */
function describe(batch: Batch, now: number, paidOut: boolean, details: VaultDetails, claimPending = false): { label: string; action?: Action } {
  const offer = (kind: Action["kind"], label: string, fallback: boolean): Action | undefined =>
    batch.actions.includes(kind) ? { kind, label, fallback } : undefined;
  switch (batch.state) {
    case "pending": {
      const left = Number(batch.dispatchableAt) - now;
      return left > 0
        ? { label: `Queued. Sent to the vault in ${fmt(left)} at the earliest.`, action: offer("quit", "Cancel and take it back", false) }
        : { label: "Queued. Ready to be sent; waiting for the keeper.", action: offer("dispatch", "Send the batch now", true) };
    }
    case "dispatched": {
      const expired = now >= Number(batch.cancelsAt);
      const late = now >= Number(batch.dispatchedAt) + FINALIZE_AFTER_SECONDS;
      const label =
        "Processing. Only the batch total is being decrypted, by the Zama KMS; individual amounts stay encrypted.";
      if (expired) return { label: "Processing timed out.", action: { kind: "finalize", label: "Cancel and get it back", fallback: true } };
      if (late) return { label, action: { kind: "finalize", label: "Settle now", fallback: true } };
      return { label };
    }
    case "finalized": {
      const rate = Number(batch.exchangeRate.rate) / 10 ** batch.exchangeRate.decimals;
      if (paidOut) return { label: `Done. Your ${details.share.symbol} shares are in your wallet. Reveal them below.` };
      if (batch.actions.includes("claim") && claimPending) return { label: "Settled. Checking whether the keeper already delivered your shares…" };
      return { label: `Settled at ${rate} ${details.share.symbol} per ${details.asset.symbol}. Waiting for the keeper to deliver your shares.`, action: offer("claim", "Claim my shares now", true) };
    }
    case "canceled":
      if (paidOut) return { label: "Canceled, and your deposit was returned." };
      return { label: "The batch did not go through. Your deposit can be taken back.", action: offer("quit", "Get it back", false) };
    default:
      return batch satisfies never;
  }
}

/** Your remaining deposit in the batch, decrypted under an existing permit (never prompts). */
function useRemainingDeposit(batch: StoredBatch, deposit: `0x${string}` | null | undefined, permitContracts: Address[]) {
  const { data: hasPermit } = useHasPermit({ contractAddresses: permitContracts });
  const { data } = useDecryptValues(deposit ? [{ encryptedValue: deposit, contractAddress: batch.batcher }] : [], {
    enabled: hasPermit === true && Boolean(deposit),
  });
  const value = deposit ? data?.[deposit] : undefined;
  return typeof value === "bigint" ? value : undefined;
}

function useWallClock() {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const id = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function fmt(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : m > 0 ? `${m}m ${s}s` : `${s}s`;
}

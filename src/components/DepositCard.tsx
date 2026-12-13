"use client";

import { useState } from "react";
import { useConfidentialBalance, useHasPermit } from "@zama-fhe/react-sdk";
import { useDeposit, useOpenBatches } from "@zama-fhe/react-sdk/vaults";
import { matchZamaError, VaultJoinUnconfirmedError } from "@zama-fhe/sdk";
import type { JoinOutcome } from "@zama-fhe/sdk/vaults";
import { formatUnits, parseEventLogs, parseUnits, type Address, type Hex, type PublicClient } from "viem";
import { DEPOSIT_BATCHER, txUrl, VAULT } from "@/lib/config";
import { describeError } from "@/lib/errors";
import { checkAcl } from "@/lib/acl";
import { addBatch } from "@/lib/batches";
import { depositHandle, totalDepositsHandle } from "@/lib/handles";
import type { useRecorder } from "@/lib/recorder";
import { BATCHER_ABI, type VaultDetails } from "@/lib/vault-details";

interface Props {
  details: VaultDetails;
  account: Address;
  canWrite: boolean;
  permitContracts: Address[];
  recorder: ReturnType<typeof useRecorder>;
}

function parseAmount(value: string, decimals: number): bigint {
  try {
    return value ? parseUnits(value, decimals) : 0n;
  } catch {
    return 0n;
  }
}

/** Step 3: encrypt an amount in the browser and join the vault's open deposit batch. */
export function DepositCard({ details, account, canWrite, permitContracts, recorder }: Props) {
  const [amount, setAmount] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState<Hex | undefined>();
  const [recordError, setRecordError] = useState<string | undefined>();
  const client = recorder.client as PublicClient | undefined;

  const open = useOpenBatches(VAULT, "deposit");
  const paused = open.data ? open.data.length === 0 || open.data.some((b) => b.paused) : undefined;
  const nextBatch = open.data?.[0];

  const permit = useHasPermit({ contractAddresses: permitContracts });
  const balance = useConfidentialBalance({ address: details.asset.address, account }, { enabled: permit.data === true });

  const afterJoin = async ({ batches: [joined], txHashes }: JoinOutcome) => {
    setAmount("");
    const txHash = txHashes[txHashes.length - 1];
    if (!joined || !txHash || !client) return;
    try {
      const receipt = await client.waitForTransactionReceipt({ hash: txHash });
      addBatch(account, { ...joined, direction: "deposit", joinedBlock: receipt.blockNumber.toString() });
      const event = parseEventLogs({ abi: BATCHER_ABI, logs: receipt.logs, eventName: "Joined" }).find(
        (log) => log.args.batchId === joined.batchId,
      );
      const [mine, total] = await Promise.all([
        depositHandle(client, joined.batcher, joined.batchId, account),
        totalDepositsHandle(client, joined.batcher, joined.batchId),
      ]);
      const subjects = [
        { address: account, label: "You" },
        { address: joined.batcher, label: "Deposit batcher" },
      ];
      const handles = [
        ...(event ? [{ label: "The amount you just joined with", handle: event.args.amount, contract: joined.batcher }] : []),
        { label: `Your deposit in batch #${joined.batchId}`, handle: mine, contract: joined.batcher },
        { label: `Batch #${joined.batchId} total (all depositors)`, handle: total, contract: joined.batcher },
      ];
      const acl = (await Promise.all(handles.map((h) => checkAcl(client, h.handle, subjects)))).flat();
      await recorder.recordTx("deposit", txHash, { batchId: joined.batchId.toString(), handles, acl });
    } catch (error) {
      setRecordError(describeError(error, "Could not record the deposit"));
    }
  };

  const deposit = useDeposit({
    onSuccess: (outcome) => void afterJoin(outcome),
    onError: (error) => {
      // The join was mined: a retry would deposit twice.
      if (error instanceof VaultJoinUnconfirmedError) {
        setUnconfirmed(error.txHash);
        setAmount("");
      }
    },
  });

  const parsed = parseAmount(amount, details.asset.decimals);
  const reason = (() => {
    if (!canWrite) return "Connect on Sepolia";
    if (paused === undefined) return open.error ? (matchZamaError(open.error, { VAULT_BATCHER_PAUSED: () => "This vault takes no deposits now" }) ?? "Could not read the vault") : "Loading…";
    if (paused) return "This vault takes no deposits now";
    if (parsed === 0n) return "Enter an amount";
    if (!permit.data || balance.data === undefined) return "Reveal your balance first";
    if (parsed > balance.data) return "Amount is above your balance";
    return null;
  })();

  return (
    <section className="card stack">
      <div>
        <p className="eyebrow">PRIVATE EARN</p>
        <h3>Make a confidential deposit</h3>
        <p className="muted small">
          Your individual amount is encrypted in this browser before it leaves. It joins a shared batch. Individual deposits remain encrypted; only the aggregate batch total is made publicly decryptable for settlement.
          {nextBatch && (
            <>
              {" "}Next batch #{nextBatch.batchId.toString()} can be sent{" "}
              {new Date(Number(nextBatch.dispatchableAt) * 1000).toLocaleTimeString()} at the earliest.
            </>
          )}
        </p>
      </div>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (reason !== null) return;
          setSubmitted(false);
          setUnconfirmed(undefined);
          setRecordError(undefined);
          deposit.mutate({ vault: VAULT, amount: parsed, onJoinSubmitted: () => setSubmitted(true) });
        }}
      >
        <div className="input-row">
          <input
            type="number"
            inputMode="decimal"
            step="any"
            min="0"
            placeholder="0.00"
            value={amount}
            disabled={deposit.isPending}
            onChange={(e) => setAmount(e.target.value)}
            aria-label="Amount to deposit"
          />
          <span className="input-unit">{details.asset.symbol}</span>
        </div>
        <button className="btn btn-primary btn-full" type="submit" disabled={deposit.isPending || reason !== null}>
          {deposit.isPending ? (submitted ? "Waiting for the transaction…" : "Confirm in your wallet…") : (reason ?? "Deposit")}
        </button>
      </form>
      <p className="muted small">
        Joining this one vault directly shows on-chain which vault you chose, but never how much. A vault group would hide
        the vault too; this demo keeps one vault for clarity.
      </p>
      {deposit.data && (
        <p className="success">
          Your deposit is queued in batch #{deposit.data.batches[0]?.batchId.toString()}. Shares arrive after the batch is processed. Sepolia batch timing depends on the vault schedule.
        </p>
      )}
      {unconfirmed && (
        <p className="note">
          The deposit was mined but the app could not confirm its batch. Do not deposit again:{" "}
          <a href={txUrl(unconfirmed)} target="_blank" rel="noreferrer">check the transaction</a>.
        </p>
      )}
      {deposit.error && !unconfirmed && <p className="error">{describeError(deposit.error, "Deposit failed")}</p>}
      {recordError && <p className="error">{recordError}</p>}
      {balance.data !== undefined && (
        <p className="muted small">Available: {formatUnits(balance.data, details.asset.decimals)} {details.asset.symbol}</p>
      )}
      <p className="muted small mono">Batcher {DEPOSIT_BATCHER}</p>
    </section>
  );
}

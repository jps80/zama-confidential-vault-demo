"use client";

import { useEffect, useRef } from "react";
import type { Address, PublicClient } from "viem";
import { batchKey, useBatches, type StoredBatch } from "@/lib/batches";
import { discoverBatchSteps } from "@/lib/keeper";
import { useBatchProgress } from "@/lib/progress";
import type { useRecorder } from "@/lib/recorder";
import type { VaultDetails } from "@/lib/vault-details";

interface Props {
  details: VaultDetails;
  custody: Address;
  permitContracts: Address[];
  recorder: ReturnType<typeof useRecorder>;
}

/**
 * Always mounted, renders nothing. Records the steps Zama's keeper sends for each batch the
 * custody joined (dispatch, finalize, claim), from the batcher's events, whatever page is open.
 */
export function KeeperWatcher(props: Props) {
  const batches = useBatches(props.custody);
  return (
    <>
      {batches.map((b) => (
        <Watch key={batchKey(b)} batch={b} {...props} />
      ))}
    </>
  );
}

function Watch({ batch, details, custody, permitContracts, recorder }: Props & { batch: StoredBatch }) {
  const { read, paidOut } = useBatchProgress(batch, custody, permitContracts);
  const seen = useRef("");
  const state = read.data?.state;
  useEffect(() => {
    if (!state || state === "pending" || !recorder.client) return;
    const stamp = `${state}:${paidOut}`;
    if (seen.current === stamp) return;
    seen.current = stamp;
    discoverBatchSteps(recorder.client as PublicClient, recorder, batch, custody, details).catch(() => {
      seen.current = ""; // retry on the next change
    });
  }, [state, paidOut, recorder, batch, custody, details]);
  return null;
}

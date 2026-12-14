"use client";

// Everything a page of one exchange needs: vault details, custody, connection, recorder.
import { useMemo, useSyncExternalStore } from "react";
import { getAddress } from "viem";
import { useCanWrite } from "@/components/ConnectBar";
import { DEPOSIT_BATCHER, REDEEM_BATCHER } from "@/lib/config";
import { useCustody, type Exchange } from "@/lib/exchanges";
import { useRecorder } from "@/lib/recorder";
import { useVaultDetails } from "@/lib/vault-details";

export function useExchange(ex: Exchange) {
  const { details, error } = useVaultDetails();
  const { canWrite, account } = useCanWrite();
  const custody = useCustody(ex.id);
  const recorder = useRecorder(details);
  const isCustody = Boolean(account && custody && getAddress(account) === custody);
  const permitContracts = useMemo(
    () => (details ? [details.asset.address, details.share.address, DEPOSIT_BATCHER, REDEEM_BATCHER] : []),
    [details],
  );
  return { details, detailsError: error, account, custody, isCustody, custodyReady: canWrite && isCustody, canWrite, recorder, permitContracts };
}

const noop = () => () => {};
/** The app's state lives in the browser: render client-side only (avoids hydration mismatches). */
export function useMounted() {
  return useSyncExternalStore(noop, () => true, () => false);
}

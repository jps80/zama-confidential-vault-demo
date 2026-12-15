"use client";

import { useEffect, useRef } from "react";
import { useConfidentialBalance, useGrantPermit, useHasPermit } from "@zama-fhe/react-sdk";
import { formatUnits, type Address } from "viem";
import { describeError } from "@/lib/errors";
import type { Step } from "@/lib/run";
import type { TokenInfo } from "@/lib/vault-details";

interface Props {
  label: string;
  token: TokenInfo;
  account: Address;
  /** One permit covers every contract the app decrypts from: one signature, not one per token. */
  permitContracts: Address[];
  revealKind: Extract<Step["kind"], "reveal-asset" | "reveal-share">;
  onPermitSigned: () => void;
  onRevealed: (kind: Props["revealKind"], value: string) => void;
}

/**
 * A confidential balance, hidden until the user clicks (spec: balance revealed only on request).
 * The first reveal asks for one EIP-712 signature: no transaction, no gas.
 */
export function BalanceRow({ label, token, account, permitContracts, revealKind, onPermitSigned, onRevealed }: Props) {
  const permit = useHasPermit({ contractAddresses: permitContracts });
  const grant = useGrantPermit({ onSuccess: onPermitSigned });
  const balance = useConfidentialBalance({ address: token.address, account }, { enabled: permit.data === true });
  const asked = useRef(false);
  const lastRecorded = useRef<bigint | undefined>(undefined);

  // First reveal (permit just granted): record once the decrypted value arrives.
  useEffect(() => {
    if (!asked.current || balance.data === undefined || lastRecorded.current !== undefined) return;
    lastRecorded.current = balance.data;
    onRevealed(revealKind, formatUnits(balance.data, token.decimals));
  }, [balance.data, onRevealed, revealKind, token.decimals]);

  const reveal = () => {
    asked.current = true;
    if (!permit.data) {
      grant.mutate(permitContracts);
      return;
    }
    // Permit already held: the value may be cached and unchanged, so record from the click itself.
    void balance.refetch().then((r) => {
      if (r.data === undefined) return;
      lastRecorded.current = r.data;
      onRevealed(revealKind, formatUnits(r.data, token.decimals));
    });
  };

  const shown = asked.current && balance.data !== undefined;
  const error = permit.error ?? grant.error ?? balance.error;

  return (
    <div className="stack">
      <div className="row">
        <div>
          <p className="eyebrow">{label}</p>
          <div className="balance">
            {shown ? (
              `${formatUnits(balance.data!, token.decimals)} ${token.symbol}`
            ) : (
              <span className="hidden-value">•••••• {token.symbol}</span>
            )}
          </div>
        </div>
        <button className="btn btn-sm btn-secondary" onClick={reveal} disabled={grant.isPending || balance.isFetching}>
          {grant.isPending ? "Sign in wallet…" : balance.isFetching && asked.current ? "Decrypting…" : shown ? "Refresh" : "Reveal"}
        </button>
      </div>
      {!permit.data && !asked.current && (
        <p className="muted small">Encrypted on-chain. Revealing asks your wallet for one signature, not a transaction.</p>
      )}
      {error && <p className="error">{describeError(error, "Could not decrypt")}</p>}
    </div>
  );
}

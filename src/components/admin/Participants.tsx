"use client";

import { useQuery } from "@tanstack/react-query";
import { useDecryptValues, useHasPermit } from "@zama-fhe/react-sdk";
import { formatUnits, getAddress, type Address, type Hex, type PublicClient } from "viem";
import { checkAcl } from "@/lib/acl";
import type { StoredBatch } from "@/lib/batches";
import { short, txUrl } from "@/lib/config";
import { exchangeOfAddress } from "@/lib/exchanges";
import { participantsFrom } from "@/lib/keeper";
import { BATCHER_ABI } from "@/lib/vault-details";

interface Props {
  batch: StoredBatch;
  custody: Address;
  client?: PublicClient;
  permitContracts: Address[];
  decimals: number;
}

/**
 * Everyone in the batch, from public Joined events (spec: exchange-backoffice, isolation).
 * This exchange's own entries decrypt under its permit. Other entries stay encrypted, and the
 * ACL contract is asked live whether this exchange has access to them.
 */
export function Participants({ batch, custody, client, permitContracts, decimals }: Props) {
  const joined = useQuery({
    queryKey: ["participants", batch.batcher, batch.batchId.toString()],
    queryFn: async () => {
      const from = BigInt(batch.joinedBlock || "0");
      const logs = await client!.getContractEvents({
        address: batch.batcher,
        abi: BATCHER_ABI,
        eventName: "Joined",
        args: { batchId: batch.batchId },
        // Bounded range: public RPCs refuse large log queries. A batch spans about an hour.
        fromBlock: from > 2_000n ? from - 2_000n : 0n,
        toBlock: from + 2_000n,
      });
      return participantsFrom(logs);
    },
    enabled: Boolean(client),
    refetchInterval: 20_000,
  });
  const rows = joined.data ?? [];
  const own = rows.filter((p) => p.address === custody);
  const others = rows.filter((p) => p.address !== custody);

  const { data: hasPermit } = useHasPermit({ contractAddresses: permitContracts });
  const decrypted = useDecryptValues(own.map((p) => ({ encryptedValue: p.handle, contractAddress: batch.batcher })), {
    enabled: hasPermit === true && own.length > 0,
  });
  const acl = useQuery({
    queryKey: ["acl-others", others.map((p) => p.handle).join(","), custody],
    queryFn: async () => {
      const out: Record<string, boolean | null> = {};
      for (const p of others) {
        const [check] = await checkAcl(client!, p.handle, [{ address: custody, label: "us" }], false);
        out[p.handle] = check?.allowed ?? null;
      }
      return out;
    },
    enabled: Boolean(client) && others.length > 0,
  });

  if (joined.isPending) return <p className="small muted">Reading participants…</p>;
  if (rows.length === 0) return <p className="small muted">No participants found.</p>;

  return (
    <table className="table compact parts">
      <thead>
        <tr><th>Participant</th><th>On-chain amount</th><th>What we can read</th><th>Tx</th></tr>
      </thead>
      <tbody>
        {rows.map((p) => {
          const mine = p.address === custody;
          const name = mine ? "Us" : (exchangeOfAddress(p.address)?.name ?? `External ${short(p.address)}`);
          const value = mine ? decrypted.data?.[p.handle as Hex] : undefined;
          return (
            <tr key={p.txHash} className={mine ? "mine" : ""}>
              <td><b>{name}</b><div className="mono muted">{short(getAddress(p.address))}</div></td>
              <td className="mono secret">{p.handle.slice(0, 14)}…{p.handle.slice(-6)} 🔒</td>
              <td>
                {mine ? (
                  typeof value === "bigint" ? <b className="clear">{formatUnits(value, decimals)} USDC</b> : <span className="muted">{hasPermit ? "Decrypting…" : "Unlock the treasury to read"}</span>
                ) : acl.data?.[p.handle] === false ? (
                  <span className="noaccess">No access · ACL check: not allowed</span>
                ) : (
                  <span className="muted">Checking access…</span>
                )}
              </td>
              <td><a href={txUrl(p.txHash)} target="_blank" rel="noreferrer" className="mono">{short(p.txHash)}</a></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

"use client";

import { formatUnits, parseAbi } from "viem";
import { useReadContracts } from "wagmi";
import { addressUrl, chain, short } from "@/lib/config";
import type { VaultDetails } from "@/lib/vault-details";

const ABI = parseAbi([
  "function totalAssets() view returns (uint256)",
  "function totalSupply() view returns (uint256)",
  "function balanceOf(address) view returns (uint256)",
  "function decimals() view returns (uint8)",
]);

/** The ERC-4626 vault's public state, live. What anyone sees, before any decryption. */
export function VaultPanel({ details }: { details: VaultDetails }) {
  const at = { address: details.erc4626, abi: ABI, chainId: chain.id } as const;
  const { data } = useReadContracts({
    contracts: [
      { ...at, functionName: "totalAssets" },
      { ...at, functionName: "totalSupply" },
      { ...at, functionName: "balanceOf", args: [details.share.address] },
      { ...at, functionName: "decimals" },
    ],
    query: { refetchInterval: 30_000 },
  });
  const [assets, supply, wrapper, dec] = (data ?? []).map((r) => r.result) as [bigint?, bigint?, bigint?, number?];
  const d = dec ?? 18;
  const pct = supply && wrapper !== undefined && supply > 0n ? Number((wrapper * 10000n) / supply) / 100 : undefined;
  return (
    <div className="kpi-grid">
      <Kpi label="Vault total (public)" value={assets !== undefined ? `${Number(formatUnits(assets, details.asset.decimals)).toLocaleString("en-US")} USDC` : "—"} />
      <Kpi label="Vault shares issued" value={supply !== undefined ? Number(formatUnits(supply, d)).toLocaleString("en-US") : "—"} />
      <Kpi label="Held by confidential holders, together" value={wrapper !== undefined ? `${Number(formatUnits(wrapper, d)).toLocaleString("en-US")}${pct !== undefined ? ` (${pct}%)` : ""}` : "—"} />
      <p className="small muted kpi-note">
        Public on-chain data of the ERC-4626 vault <a className="mono" href={addressUrl(details.erc4626)} target="_blank" rel="noreferrer">{short(details.erc4626)}</a>. It shows how much the confidential holders hold together, never who holds what.
      </p>
    </div>
  );
}

export function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="kpi">
      <span className="muted small">{label}</span>
      <b className="mono">{value}</b>
    </div>
  );
}

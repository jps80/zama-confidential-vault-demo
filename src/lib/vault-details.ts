"use client";

// Reads the vault's asset, share and ERC-4626 vault from its deposit batcher, so nothing but
// the batchers is configured. Works without a wallet: wagmi reads through the public RPC.
import { useMemo } from "react";
import { decimalsContract, nameContract, rateContract, symbolContract } from "@zama-fhe/sdk";
import { parseAbi, type Address } from "viem";
import { useReadContracts } from "wagmi";
import { chain, DEPOSIT_BATCHER } from "@/lib/config";

export const BATCHER_ABI = parseAbi([
  "function fromToken() view returns (address)",
  "function toToken() view returns (address)",
  "function vault() view returns (address)",
  "function deposits(uint256 batchId, address account) view returns (bytes32)",
  "function totalDeposits(uint256 batchId) view returns (bytes32)",
  "function unwrapRequestId(uint256 batchId) view returns (bytes32)",
  "event Joined(uint256 indexed batchId, address indexed account, bytes32 amount)",
  "event BatchDispatched(uint256 indexed batchId)",
  "event BatchFinalized(uint256 indexed batchId, uint64 exchangeRate)",
  "event BatchCanceled(uint256 indexed batchId)",
  "event Claimed(uint256 indexed batchId, address indexed account, bytes32 amount)",
  "event Quit(uint256 indexed batchId, address indexed account, bytes32 amount)",
]);

export interface TokenInfo {
  address: Address;
  symbol: string;
  decimals: number;
  /** Underlying units per confidential unit (ERC7984ERC20Wrapper.rate()). */
  rate: bigint;
}

export interface VaultDetails {
  name: string;
  erc4626: Address;
  asset: TokenInfo;
  share: TokenInfo;
}

export function useVaultDetails(): { details?: VaultDetails; error?: Error } {
  const targets = useReadContracts({
    contracts: (["fromToken", "toToken", "vault"] as const).map((functionName) => ({
      address: DEPOSIT_BATCHER,
      abi: BATCHER_ABI,
      functionName,
      chainId: chain.id,
    })),
  });
  const [asset, share, erc4626] = (targets.data ?? []).map((read) => read.result as Address | undefined);
  const ready = Boolean(asset && share && erc4626);

  const reads = useReadContracts({
    contracts: ready
      ? [
          { ...nameContract(erc4626!), chainId: chain.id },
          { ...symbolContract(asset!), chainId: chain.id },
          { ...decimalsContract(asset!), chainId: chain.id },
          { ...rateContract(asset!), chainId: chain.id },
          { ...symbolContract(share!), chainId: chain.id },
          { ...decimalsContract(share!), chainId: chain.id },
          { ...rateContract(share!), chainId: chain.id },
        ]
      : [],
    query: { enabled: ready },
  });

  return useMemo(() => {
    const failed =
      targets.error ??
      targets.data?.find((read) => read.status === "failure")?.error ??
      reads.error ??
      reads.data?.find((read) => read.status === "failure")?.error;
    if (failed) return { error: failed as Error };
    if (!ready || reads.data?.length !== 7) return {};
    const [name, aSym, aDec, aRate, sSym, sDec, sRate] = reads.data.map((read) => read.result) as [
      string,
      string,
      number,
      bigint,
      string,
      number,
      bigint,
    ];
    return {
      details: {
        name,
        erc4626: erc4626!,
        asset: { address: asset!, symbol: aSym, decimals: aDec, rate: aRate },
        share: { address: share!, symbol: sSym, decimals: sDec, rate: sRate },
      },
    };
  }, [targets.data, targets.error, reads.data, reads.error, ready, asset, share, erc4626]);
}

"use client";

// Reads the encrypted handles the access cards talk about, straight from the contracts.
import { parseAbi, type Address, type Hex, type PublicClient } from "viem";
import { BATCHER_ABI } from "@/lib/vault-details";

const TOKEN_ABI = parseAbi([
  "function confidentialBalanceOf(address account) view returns (bytes32)",
  "function underlying() view returns (address)",
]);

export const ERC20_ABI = parseAbi([
  "function balanceOf(address account) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)",
  "function mint(address to, uint256 amount)",
]);

export async function balanceHandle(client: PublicClient, token: Address, account: Address): Promise<Hex> {
  return client.readContract({ address: token, abi: TOKEN_ABI, functionName: "confidentialBalanceOf", args: [account] });
}

export async function underlyingOf(client: PublicClient, token: Address): Promise<Address> {
  return client.readContract({ address: token, abi: TOKEN_ABI, functionName: "underlying" });
}

export async function depositHandle(client: PublicClient, batcher: Address, batchId: bigint, account: Address, blockNumber?: bigint): Promise<Hex> {
  return client.readContract({ address: batcher, abi: BATCHER_ABI, functionName: "deposits", args: [batchId, account], blockNumber });
}

export async function totalDepositsHandle(client: PublicClient, batcher: Address, batchId: bigint, blockNumber?: bigint): Promise<Hex> {
  return client.readContract({ address: batcher, abi: BATCHER_ABI, functionName: "totalDeposits", args: [batchId], blockNumber });
}

export async function unwrapRequestIdOf(client: PublicClient, batcher: Address, batchId: bigint): Promise<Hex> {
  return client.readContract({ address: batcher, abi: BATCHER_ABI, functionName: "unwrapRequestId", args: [batchId] });
}

// ─── App configuration ─────────────────────────────────────────────────────────
// One vault on one chain. Every address that is not a protocol preset comes from env, with
// defaults for the Sepolia vault used in the recorded run. The asset, share and ERC-4626
// addresses are NOT configured: they are read from the deposit batcher on-chain
// (see useVaultDetails), so a wrong doc address fails loudly instead of silently.
import { sepolia as fheSepolia } from "@zama-fhe/sdk/chains";
import { defineVault } from "@zama-fhe/sdk/vaults";
import { defineChain, getAddress, isAddress, type Address } from "viem";
import { sepolia as viemSepolia } from "viem/chains";

export const SDK_VERSION = "3.9.2";

function envAddress(name: string, value: string | undefined, fallback: Address): Address {
  // Next.js inlines an unset NEXT_PUBLIC_* variable as "", so `||`, not `??`.
  const raw = value || fallback;
  if (!isAddress(raw)) throw new Error(`${name} is not a valid address: ${raw}`);
  return getAddress(raw);
}

const RPC_URL = process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL || fheSepolia.network;

/** Wallet-facing chain, with the same RPC the SDK reads from. */
export const chain = defineChain({
  ...viemSepolia,
  rpcUrls: { default: { http: [RPC_URL] } },
});

/** Zama protocol preset for Sepolia (ACL, KMS, input verifier, relayer, router). */
export const fheChain = { ...fheSepolia, network: RPC_URL };

export const EXPLORER_URL = (
  process.env.NEXT_PUBLIC_EXPLORER_URL || "https://sepolia.etherscan.io"
).replace(/\/$/, "");

export const DEPOSIT_BATCHER = envAddress(
  "NEXT_PUBLIC_DEPOSIT_BATCHER",
  process.env.NEXT_PUBLIC_DEPOSIT_BATCHER,
  "0x3bF788Df17883354e36ce484666AEDF480eC830E",
);
export const REDEEM_BATCHER = envAddress(
  "NEXT_PUBLIC_REDEEM_BATCHER",
  process.env.NEXT_PUBLIC_REDEEM_BATCHER,
  "0x348c6057d679C5F6Fab034d38872E40394B06849",
);

/** The vault on its own (design D2): every join has one leg and lands in one batch. */
export const VAULT = defineVault({
  id: "quillow-usdc-yield",
  chainId: chain.id,
  batchers: { deposit: DEPOSIT_BATCHER, redeem: REDEEM_BATCHER },
});

/** Norvane's omnibus custody: the only account that places customer orders (spec: multi-exchange). */
export const NORVANE_CUSTODY = envAddress(
  "NEXT_PUBLIC_NORVANE_CUSTODY",
  process.env.NEXT_PUBLIC_NORVANE_CUSTODY,
  "0x4b50A438F47Bc8CDd95326D8266187DCda52f001",
);
export const isNorvane = (account?: string) => Boolean(account) && getAddress(account!) === NORVANE_CUSTODY;

export const ACL_ADDRESS = getAddress(fheChain.aclContractAddress);

export const txUrl = (hash: string) => `${EXPLORER_URL}/tx/${hash}`;
export const addressUrl = (address: string) => `${EXPLORER_URL}/address/${address}`;
export const short = (value: string) => `${value.slice(0, 6)}…${value.slice(-4)}`;

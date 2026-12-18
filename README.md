# Two exchanges × Zama Confidential Vaults

> **Hosted app:** https://zama-confidential-vault-demo.vercel.app · **Demo mode (no wallet):** https://zama-confidential-vault-demo.vercel.app/demo · **Video:** _coming soon (link will be added here)_

Two fictional centralized exchanges, **Norvane** and **Kestrel**, offer their customers stablecoin yield ("Earn") through the **same** Zama Confidential Vault on Sepolia. Customers subscribe, cancel and redeem in each exchange's app. Each exchange places the orders from its own omnibus custody address, with encrypted amounts. Only each settlement batch's total is ever decrypted, and each exchange can read only its own positions.

## Partner and what was adapted

- **Partner type:** exchange, with omnibus custody. Customers never sign on-chain. They authorise orders in the exchange app, and the exchange's custody signs. The second exchange exists to prove isolation: both use the same vault and the same batches, and neither can read the other.
- **Customer apps** (`/norvane`, `/kestrel`): two distinct brands, with Earn, Assets, subscribe, cancel (before the batch is sent) and redeem (through the vault's redeem batch). There is no technical wording; balances come from a simulated ledger, labelled as such.
- **Back-office per exchange** (`/<exchange>/admin`): this is where the exchange sees Zama's value. It shows:
  - the custody signer;
  - the treasury, with balances encrypted on-chain and decrypted with the exchange's own permit;
  - the yield vault's public state;
  - every batch with all its participants: its own amounts decrypted, the other exchange's amounts encrypted, with a **live ACL check proving no access**;
  - the customer ledger reconciled against the on-chain position;
  - the on-chain activity, with who signed each step.
- **MetaMask** stands in for each exchange's custody signer (MPC/HSM in production). Use one MetaMask account per exchange.
- **Demo mode** (`/demo`): a wallet-free, step-by-step replay of a recorded Sepolia run, with each transaction linked.
- **Previous single-exchange version:** branch `backup/v1-norvane-replay`.

## Run it

```bash
npm install
cp .env.example .env.local   # optional: every variable has a Sepolia default
npm run dev                  # http://localhost:3000
```

You need Node 20+ and, for live steps, MetaMask on Sepolia with two funded accounts, one per exchange. Open `/` to choose an exchange. In each back-office, connect that exchange's account. For Kestrel the first time, click "Use it as Kestrel custody". Use **Prefund** if the custody has no cUSDC. The relayer is reached through the same-origin proxy at `/api/relayer`. On Sepolia it needs no API key.

## Versions, addresses and the recorded run

- Zama SDK: `@zama-fhe/sdk` and `@zama-fhe/react-sdk` **3.9.2** (npm `latest`)
- Vault (Sepolia):
  - Deposit batcher: `0x3bF788Df17883354e36ce484666AEDF480eC830E`
  - Redeem batcher: `0x348c6057d679C5F6Fab034d38872E40394B06849`
- Read from the batcher on-chain:
  - cUSDCMock: `0x7c5BF43B851c1dff1a4feE8dB225b87f2C223639`
  - Share token: `0x16F928eb87505eDD08554aa8B28c30f46F7B0c66`
  - ERC-4626 vault: `0xAbca19eaBB28E7Af4D4497916e3212E705Bbed59`
- FHEVM ACL (Sepolia preset): `0xf0Ffdc93b7E186bC2f8CB3dAA75D86d1930A433D`
- Recorded runs (`data/`):
  - **15 Dec 2026, batch #740: Norvane and Kestrel in the same batch** (`run-2026-12-15-*-batch740.json`). It is replayed in `/demo` from Norvane's side (`run-2026-12-15-norvane-batches740-741.json`; Norvane's join-time handle and ACL reads came from a lagging RPC node and were removed).
    - Norvane custody `0x25D8…70a9`: join `0x5b013c12b7ead8b31d5c0e105136f6ac9182f7c6674cc940dc2485b486344218`.
    - Kestrel custody `0x4b50…f001`: join `0x63c79960aa65a5e616bcc5751204f723573f595091dc4ca64aa02267a10626fe`.
    - Zama keeper: dispatch `0x52f48cdb1019dd3cff29a7280499350e894ac59bb16b95fa38f4d1f80acc63dc`, finalize `0xbd46246d85787e40f415504ace4a2b0ee4f59825c400c126e150f6a534780ed0` (public batch total 55 USDC; vault 497,742.83 → 497,797.83 USDC), claim `0x85a6623907868d5c1c005e11f893613159b08795ecef9b7c70c5fdd0228f294b`.
    - Amounts, derived only from balances each exchange decrypted for itself: Kestrel 22 USDC, Norvane 33 USDC. Kestrel's figure comes from its cUSDC balance (56 → 29 across batches #740 and #741) minus its #741 deposit (share balance 266 → 271 = 5 shares at the public 1:1 rate). Norvane's is consistent (131 → 93 = 33 + 5).
  - 18 Dec 2026, Norvane alone: deposit batch #811 (20 USDC, join `0x6037aa11a5eb6897d3813b3e4c4b3ff4ab4203694c1afb440395921a37bf8cd8`, keeper dispatch `0x41ebb143c506d692474109144168b3e7343beb86391cb69d653f40a112e82221`, finalize `0x2fa0033fa0440aa4cbfc5a97836aa144001295f7aa6139c3002a3a4aec93196e`, claim from custody `0xc6a1445f30de79fcceaee7cdf69af53edc12ccbc5d104da82341da64009faa4d`), then a redeem joined to redeem batch #816 (`0x6a9222cac8c052c2608ee267847028f1f6ef3c69244e0805e84f2f0b440c12e5`) (`run-2026-12-18-norvane-batch811-redeem816.json`).
  - 15 Dec 2026, batch #741: both exchanges again, 5 USDC each, public total 10 USDC (`run-2026-12-15-*-batch741.json`; Kestrel's #740 and #741 runs merged in `run-2026-12-15-kestrel-batches740-741.json`).
    - Kestrel join `0xe81334c0e1ae3a975749d706ed8f3848ecdb36b4ad276d8f63b33fed7cab6da2`, Norvane join `0x13588c0b43886c49eff7e5a719079a1ff1822b81cab1e9634199ac3062bc931c`.
    - Zama keeper: dispatch `0xd276f9b864de5aa44737a37968dc1f9ee91f626e8f7386230518c184de026dfd`, finalize `0x5d5a453d4bef306f1daf1d8f2ba4539c1cb1024fc20cab85c9a00476dc1005ab`, claim `0x34b8925733e891f6a60ae961795d19e6a7c3dd6c08923e38ac9e3acc3171a2d5`.
  - 14 Dec 2026, batch #722, account `0x25D8…70a9` (`run-2026-12-14-kestrel.json`).
  - 13 Dec 2026, batch #692, account `0x4b50…f001`, single-exchange version (`run-2026-12-13.json`). Its transactions are in the table below.

| Step | Sent by | Transaction |
|------|---------|-------------|
| Mint mock USDC | custody | `0x48b61317e20e14d111eba5668059c8d3d6c919f96db3abd8855c61335d6ab0b0` |
| Shield to cUSDC | custody | `0xe1a2b380a363f360de9b193a23d12c05b645dc481977c47b27751260d91f214b` |
| Join batch #692 | custody | `0xf56e451d0a2b2ee5da995f3726e94509fcd69355fa8a479e98dedcdc557f4242` |
| Dispatch | Zama keeper | `0x47553103654d91e24b0ce43837c09c58f351738f466eb1f23ab22c68936c4b30` |
| Finalize | Zama keeper | `0xa83670a49bf22c3f6286317b5246708db764ab6043b306597b65385a8b569f21` |
| Claim | Zama keeper | `0xe85b35cf641710fa17a3792c70c73c20b5943747848a85e58ca75d056cd506fe` |
| Claim (redundant, app bug since fixed) | custody | `0x1c99a5a19dd832bfa5cb1a82bd4de47387fadb8ee73261f05367056e48689564` |

## For engineers

### Who sends, who can access, who can decrypt

All grants below come from the OpenZeppelin confidential contracts (`BatcherConfidential`, `ERC7984`, `ERC7984ERC20Wrapper`). In the recorded run, the app checked them against the ACL contract on Sepolia (`persistAllowed`, `isAllowedForDecryption`). **20 out of 20 checks matched.**

| Step | Sent by | Encrypted value | Access (ACL grant) | Who can decrypt, how |
|------|---------|-----------------|--------------------|----------------------|
| Shield | custody | omnibus cUSDC balance | omnibus: `allow`; cUSDC: `allowThis` | omnibus only, through a user decryption with an EIP-712 permit, relayed to the KMS |
| Join | custody | amount joined | omnibus: `allow`; batcher: `allow` from the cUSDC transfer (`ERC7984._update`) and `allowThis` in `_join` | omnibus only |
| Join | custody | omnibus deposit in the batch | omnibus: `allow`; batcher: `allowThis` | omnibus only |
| Join | custody | batch total | batcher: `allowThis` only | nobody yet |
| Dispatch | Zama keeper (permissionless) | batch total being unwrapped | cUSDC: `allowThis`; **`makePubliclyDecryptable`** | anyone, through public decryption by the KMS, with a proof checked on-chain (`FHE.checkSignatures`) at finalize |
| Finalize | Zama keeper (permissionless) | — | the cleartext total and the exchange rate are public | — |
| Claim | Zama keeper (permissionless; pays only the omnibus) | shares delivered; omnibus share balance | omnibus: `allow`; cShare: `allowThis` | omnibus only; the keeper cannot |

Decryption never needs a transaction. The custody key signs one EIP-712 permit. The relayer forwards the request, and the threshold KMS re-encrypts the value to a key held by the exchange. The relayer and each KMS node see only ciphertext.

### Architecture

| Built by the exchange | Provided by Zama | On-chain (Ethereum) |
|---|---|---|
| Customer app (Earn, Assets) | Relayer: input proofs, decryption requests | cUSDC (ERC-7984 wrapper) |
| Earn service: nets subscriptions per batch window | KMS threshold network: decrypts only what the ACL allows | Deposit batcher |
| Internal ledger: per-customer balances and shares | FHE coprocessors | ERC-4626 yield vault (unchanged) |
| Custody signer (MPC/HSM): omnibus key | Keeper: dispatch, settle, deliver (permissionless) | cShare (ERC-7984), ACL contract |
| Zama SDK in Node (`@zama-fhe/sdk`) | | |

### SDK calls a backend would make (core SDK 3.9.2, typechecked)

The demo signs from the browser with the React hooks. A production exchange runs the same SDK server-side and sends `prepare*` calls through its custody pipeline, as the SDK's wallet and exchange integration tutorial recommends for custodians.

```ts
import { createConfig } from "@zama-fhe/sdk/viem";
import { ZamaSDK } from "@zama-fhe/sdk";
import { node } from "@zama-fhe/sdk/node";
import { mainnet } from "@zama-fhe/sdk/chains";
import { createVaultClient, defineVault } from "@zama-fhe/sdk/vaults";

const config = createConfig({
  chains: [{ ...mainnet, auth: { __type: "ApiKeyHeader", value: RELAYER_API_KEY } }],
  publicClient,               // viem, read-only
  walletClient,               // viem, account backed by your custody
  storage: persistentStorage, // e.g. Redis: permits survive restarts
  relayers: { [mainnet.id]: node() },
});
const sdk = new ZamaSDK(config);
const vaults = createVaultClient(sdk);
const USDC_VAULT = defineVault({ id: "usdc-yield", chainId: mainnet.id, batchers: { deposit: DEPOSIT_BATCHER, redeem: REDEEM_BATCHER } });

// Prefund: shield treasury USDC (public amount)
await sdk.createWrappedToken(C_USDC).shield(amount);

// Subscribe: join the batch from the omnibus; send the calls in order, from OMNIBUS
const prepared = await vaults.prepareDeposit(USDC_VAULT, { account: OMNIBUS, amount: netAmount }, { skipBalanceCheck: true });
for (const call of prepared.calls) await custody.send(call);

// Settle: follow the batch; the keeper normally dispatches and finalizes
const batch = await vaults.readBatch(batchRef, OMNIBUS);

// Reconcile: read the omnibus position (permit signed by custody)
const shares = await sdk.createToken(C_SHARE).balanceOf(OMNIBUS);

// Optional: read-only decryption for a reporting or audit service, without the custody key
await sdk.delegations.delegateDecryption({ contractAddress: C_SHARE, delegateAddress: REPORTING });
```

### Before production

- **Relayer API key:** the mainnet relayer needs one.
- **Persistent SDK storage:** the Node default is in-memory.
- **Custody signing:** sign through `prepare*` calls.
- **Netting:** combine subscriptions per batch window.
- **Uncertain outcomes:** look up `txHash` on `VaultJoinUnconfirmedError` / `TransactionOutcomeUnknownError` before any retry.
- **Vault groups:** consider vault groups to also hide which vault was chosen.
- **The batch total is public:** the exchange's amount is hidden only when other depositors share the batch.

## How this repository was built

The repository is spec-driven with [OpenSpec](https://github.com/Fission-AI/OpenSpec):
- `openspec/specs/`: current behaviour
- `openspec/changes/`: in progress
- `openspec/changes/archive/`: done

Run `npx @fission-ai/openspec list`.

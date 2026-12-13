# Norvane Exchange × Zama Confidential Vaults

> Hosted app: _TBD_ · Video: _TBD_

**Norvane Exchange** is a fictional centralized exchange. It offers its customers stablecoin yield ("Earn") through Zama Confidential Vaults on Sepolia. A customer subscribes in the exchange app. The exchange places the order from its omnibus custody address with an encrypted amount, and only each settlement batch's total is ever decrypted.

## Partner and what was adapted

- **Partner: an exchange with omnibus custody.**
  - Customers never sign on-chain. The exchange signs every step from one custody address and keeps the per-customer split in its internal ledger.
  - Confidentiality protects the exchange's own flows (how much it allocates, and when) from competitors and front-runners. It also keeps customers' positions off the public chain.
- **A product, not a console.** The app is what a Norvane customer sees, built for a 5 to 10 minute partner demo:
  - Earn: the confidential product and the subscription.
  - Assets: the balance and the positions.
  - Position detail: status from the real batch, plus a customer-language **Privacy details** block linked to the real transactions.
- **MetaMask stands in for the custody signer.** In production, Norvane's MPC/HSM custody would sign. The presenter connects MetaMask in a footer **Demo settings** drawer. The same drawer holds prefund, the omnibus balance reveal, fallback batch actions and the run export.
- **Guided replay (`/demo`).** A wallet-free, step-by-step replay of the recorded Sepolia run. It shows the customer's screen next to an "Under the hood" card: who signed, who can see it, what Zama's technology did, the transaction, and the ACL checks recorded on-chain.
- **Simulated vs real.** Customer balances live in a simulated ledger (labelled "Demo account"). Every on-chain step is a real Sepolia transaction.

## Run it

```bash
npm install
cp .env.example .env.local   # optional: every variable has a Sepolia default
npm run dev                  # http://localhost:3000
```

You need Node 20+ and, for live steps, MetaMask on Sepolia with some Sepolia ETH. Open **Demo settings** (footer) to connect the custody signer. If the omnibus has no cUSDC, use **Prefund**. The relayer is reached through the same-origin proxy at `/api/relayer`. On Sepolia it needs no API key.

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
- Recorded run (13 Dec 2026, batch #692): `data/run-2026-12-13.json`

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

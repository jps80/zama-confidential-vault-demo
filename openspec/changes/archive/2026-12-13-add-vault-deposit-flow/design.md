# Design: add-vault-deposit-flow

## Context

See proposal.md for the why. Facts that shape the approach (verified against SDK tag `v3.9.2` and the OpenZeppelin `BatcherConfidential` source on 2026-12-11):

- `@zama-fhe/sdk/vaults` and `@zama-fhe/react-sdk/vaults` cover the whole batch lifecycle (`useDeposit`, `useBatch`, `useOpenBatches`, `useDispatch`, `useFinalize`, `useClaim`, `useQuit`).
- The SDK's Sepolia preset includes the relayer URL (`https://relayer.testnet.zama.org`), the ACL contract (`0xf0Ffdc93b7E186bC2f8CB3dAA75D86d1930A433D`) and the vault router.
- Every official React example (react-wagmi, react-viem, react-ethers) is Next.js with a same-origin relayer proxy.
- The Sepolia vault underlyings are mocks with a public `mint(address,uint256)`.
- `gauntlet-usdc-frontier-v2` has no deposit gate; `steakhouse-usdc-prime` does. Addresses come from the Confidential Vault docs, and the app reads the asset, share and ERC-4626 addresses from the batcher (`fromToken()`, `toToken()`, `vault()`) to confirm them.

## Goals / Non-Goals

**Goals:**
- One honest end-to-end deposit, explained at three levels: the plain-language line, the access card, and the on-chain evidence.
- Every claim about access is traceable to a contract function or an on-chain ACL check.

**Non-Goals:**
- A production wallet UX (onboarding, multi-account, notifications).
- An indexer: batch references live in localStorage, as in the SDK example.

## Decisions

### D1. Next.js App Router + wagmi + Zama React SDK wagmi adapter
Follows `examples/react-wagmi@v3.9.2`, so a Zama engineer reading the code sees familiar patterns. Alternative: Vite SPA calling the relayer directly. Rejected: no example does it, browser CORS behaviour against the relayer is unverified, and the proxy keeps the door open for an API key on mainnet. Hosting: Vercel (zero-config for Next.js, free tier).

### D2. One vault on its own, joined directly
`defineVault({ id, chainId: 11155111, batchers: { deposit, redeem } })` and `useDeposit({ vault })`. A single-vault deposit is one `confidentialTransferAndCall` from the user to the batcher, with no router and no operator approval. A group would hide the chosen vault, but it adds N legs to explain and quit. The UI states this trade-off in one line.

### D3. On-chain steps and the code behind each

| # | Step | Sender | Contract call | SDK |
|---|------|--------|---------------|-----|
| 1 | Mint mock USDC | user | `underlying.mint(user, amt)` | wagmi `writeContract` |
| 2 | Shield to cUSDC | user | `underlying.approve` + `cAsset.wrap(user, amt)` | `useShield` |
| 3 | Reveal cUSDC balance | user, off-chain | EIP-712 permit → relayer → KMS | `useConfidentialBalance` |
| 4 | Deposit (join) | user | `cAsset.confidentialTransferAndCall(batcher, encAmt, proof, data)` → `batcher.onConfidentialTransferReceived` → `_join` | `useDeposit` |
| 5 | Dispatch | keeper or anyone | `batcher.dispatchBatch()` → `cAsset.unwrap(batcher, batcher, total)` | `useDispatch` (fallback) |
| 6 | Finalize | keeper or anyone | `batcher.dispatchBatchCallback(batchId, cleartextTotal, kmsProof)` → `finalizeUnwrap`, ERC-4626 deposit, wrap into cShare, set exchange rate | `useFinalize` (fallback) |
| 7 | Claim | keeper or anyone | `batcher.claim(batchId, user)` → `cShare.confidentialTransfer(user, shares)` | `useClaim` (fallback) |
| 8 | Reveal cShare balance | user, off-chain | permit → relayer → KMS | `useConfidentialBalance` |

### D4. ACL model, from `BatcherConfidential` source

| Value | Created in | Grants | Who can decrypt |
|-------|-----------|--------|-----------------|
| Encrypted input amount | browser, step 4 | input proof bound to user + contract | nobody yet (ciphertext) |
| `joinedAmount` | `_join` | `allowThis` (batcher), `allow(user)` | user, via permit |
| `deposits[batchId][user]` | `_join` | `allowThis`, `allow(user)` | user |
| `totalDeposits[batchId]` | `_join` | `allowThis` only | nobody, until dispatch |
| batch total at dispatch | `dispatchBatch` | `allowTransient(cAsset)`, then the wrapper calls `makePubliclyDecryptable` | anyone: public decryption, proof checked on-chain with `FHE.checkSignatures` |
| user's shares amount | `_claim` | `allowTransient(cShare)`; the cShare transfer gives the user access to their new balance | user |
| reset deposit after claim | `_claim` | `allowThis`, `allow(user)` | user (decrypts to 0 once paid) |

The deployed batcher may be a different version from OZ `master`. So D5 checks the claims on-chain, and the UI shows "from contract source" wherever it cannot check.

### D5. On-chain ACL checks
Read `ACL.persistAllowed(handle, account)` (SDK helper `persistAllowedContract`) at the preset's `aclContractAddress` for handles the app can read (`deposits(batchId, user)`, `totalDeposits(batchId)`, the user's cAsset/cShare balance handles) against {user, batcher, cAsset, cShare}. Public decryptability: `ACL.isAllowedForDecryption(handle)`, which is in the SDK's ACL ABI at v3.9.2. Transient grants cannot be checked afterwards and are labelled "from contract source". The ACL ABI is taken from the SDK/fhevm package at the pinned version, not written by hand.

### D6. Run file
`RunFile { schemaVersion: 1, chainId, sdkVersion, addresses, steps: Step[] }`, kept in localStorage and exported as `run.json`. Keeper steps are discovered by reading the batcher's `BatchDispatched`, `BatchFinalized` and `Claimed` logs for the stored batch id. Bigints are serialised as strings.

### D7. Visual identity
"Quillow Wallet": a fictional mobile-first wallet look (centered phone-width column), with a "How this works" side rail holding the access cards. Plain-language line first, technical detail behind a toggle.

## Risks / Trade-offs

- [Batches settle about hourly; a missed keeper delays the demo] → Start the first deposit as soon as tasks 1–3 ship; fallback actions (D3, steps 5–7) let us push the batch ourselves.
- [Doc-sourced addresses could be wrong] → Read the asset, share and vault from the batcher on load; fail loudly on mismatch.
- [The deployed batcher differs from OZ master] → D5 on-chain checks; label unverifiable claims as source-based.
- [Single-vault join reveals which vault] → Stated in the UI and README as an accepted trade-off for this demo.
- [The relayer proxy adds a server dependency] → Vercel serverless route, about 30 lines; documented in the README.

## Open Questions

- Resolved (2026-12-11): `isAllowedForDecryption` is part of the ACL ABI shipped in SDK 3.9.2.

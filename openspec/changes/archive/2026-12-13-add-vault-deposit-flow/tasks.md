# Tasks

## 1. Scaffold and connect

- [x] 1.1 Create the Next.js (App Router, TypeScript) app with pinned `@zama-fhe/sdk@3.9.2`, `@zama-fhe/react-sdk@3.9.2`, wagmi, viem, react-query. Verify: `npm run build` passes.
- [x] 1.2 Add the `/api/relayer/[...path]` proxy to `https://relayer.testnet.zama.org` and the ZamaProvider with the wagmi adapter (injected connector, Sepolia only). Verify: MetaMask connects, a wrong chain triggers a switch prompt.
- [x] 1.3 Add `.env.example` (RPC URL, vault batchers, relayer URL override) and vault config via `defineVault`. Verify: the vault name and asset/share symbols are read from the batcher on load with no wallet connected.

## 2. Fund and reveal

- [x] 2.1 Mint and shield button (mint the mock underlying, then `useShield`), with the "shielded amount is public" note. Verify: two Sepolia txs, cUSDC balance handle is non-zero.
- [x] 2.2 Hidden balances with click-to-reveal via `useConfidentialBalance` for cUSDC and cShare. Verify: first reveal asks for one signature, the second asks for none.

## 3. Deposit and track (critical path)

- [x] 3.1 Deposit form with `useDeposit({ vault })`, amount validation and paused-vault handling, storing the batch ref in localStorage. Verify: one tx, the batch id is shown as "queued" and survives a reload.
- [x] 3.2 **[waits for batch]** Batch row with an exhaustive state switch over `useBatch`, earliest-dispatch countdown, and fallback dispatch/finalize/claim/quit gated on `batch.actions`. Verify: the row moves pending → dispatched → finalized on Sepolia.
- [x] 3.3 **[waits for batch]** Reveal the cShare balance after claim; remove the entry once the remaining deposit decrypts to zero. Verify: non-zero cShare balance revealed.

## 4. Access transparency

- [x] 4.1 Access card component (plain-language line plus technical detail) driven by a static step catalogue that encodes design D3/D4. Verify: a card renders for each of the 8 steps.
- [x] 4.2 On-chain ACL checks (`isAllowed`, and `isAllowedForDecryption` if present) for the known handles, shown as verified / mismatch / source-based. Verify: the user's deposit handle shows "verified" for user and batcher.

## 5. Run recording

- [x] 5.1 Run store (localStorage) that appends a step for each user tx and off-chain reveal, with handles and ACL results. Verify: after a deposit the store holds mint, shield, reveal and join steps with hashes.
- [x] 5.2 **[waits for batch]** Discover keeper txs from batcher logs (`BatchDispatched`, `BatchFinalized`, `Claimed`) for stored batch ids and append them with their real sender. Verify: the dispatch step shows the keeper address and the tx link opens on Etherscan.
- [x] 5.3 Export `run.json` (schemaVersion 1; no keys, permits or signatures). Verify: the exported file validates against the TypeScript type and a grep finds no `signature` field.

## Workflow follow-up

- Run the live deposit on Sepolia from the author's MetaMask account as soon as group 3.1 ships.
- Archive this change with `openspec archive add-vault-deposit-flow` once the run file is committed.

## Verification log (run of 2026-12-13, batch #692, data/run-2026-12-13.json)

- 3.2: batch observed pending → dispatched (keeper, 17:23) → finalized (keeper, 17:25) → claimed (keeper, 17:27). Join was at 17:12.
- 3.3: cShare balance revealed as 10 after claim.
- 4.2: 20/20 on-chain ACL checks match the grants expected from contract source; no mismatch.
- 5.2: dispatch, finalize and claim recorded with the keeper as sender.
- Fixed after the run: (a) finalize goes through Multicall3, so the cleartext total is now decoded from aggregate3; (b) the app offered "claim" after the keeper had already claimed, and a redundant claim was sent. Claim is now hidden once a Claimed event exists for the account.

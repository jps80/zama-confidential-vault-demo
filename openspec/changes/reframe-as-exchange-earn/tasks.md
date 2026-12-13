# Tasks

## 1. Close the previous change

- [x] 1.1 Load the author's `run.json` and confirm it holds the join, dispatch, finalize and claim with tx links. Mark the verified tasks in `add-vault-deposit-flow` (3.2, 3.3, 5.2, and 4.2 if no ACL mismatch), and archive it. Verify: `openspec list` shows it archived, and `openspec/specs/` holds its three specs.

## 2. Exchange shell and customer view

- [ ] 2.1 Exchange layout (header, Customer / Operations tabs, "simulated account" label) and `ledger.ts` with seed balance and positions. Verify: reload keeps the balances.
- [ ] 2.2 Earn catalogue card for the on-chain vault, and the "How Confidential Vaults work" explainer (4 steps + public/private table). Verify: no handle, ACL or contract name in the customer tab.
- [ ] 2.3 Subscribe flow: amount, validation against the ledger, custody interstitial, then `useDeposit`; position states derived from `useBatch`. Verify: a subscription shows "Pending batch" with the real batch id behind it.

## 3. Operations view

- [ ] 3.1 Custody signer banner, and the four moments built from the run file and `MOMENTS`, each with its three-column table and tx links. Verify: with the recorded run, all four moments show real tx hashes.
- [ ] 3.2 Move prefund (mint + shield) and reconcile (permit + reveal) into Operations; keep the batch tracker and fallback actions. Verify: prefund and reveal still work on Sepolia.
- [ ] 3.3 Engineers' drill-down per moment reusing `AccessCard`, closed by default, with exchange wording. Verify: no handle visible until opened.
- [ ] 3.4 Caveats (ledger-level customer privacy; public batch total), plus a check of how many depositors joined the recorded batch. Verify: the Settle moment states the real count.

## 4. Integration tab

- [ ] 4.1 Architecture diagram (exchange-built / Zama / on-chain) with labelled flows. Verify: every component carries one of the three owner tags.
- [ ] 4.2 SDK snippets per moment (`createWrappedToken(...).shield`, `prepareDeposit`, `readBatch`, `decryptBalanceAs` / permits), each linked to the recorded tx, plus the production checklist. Verify: snippets typecheck against @zama-fhe/sdk 3.9.2 in a scratch file.

## 5. Follow-ups

- [ ] 5.1 Update the `add-demo-replay` proposal and spec so the demo replays inside the exchange UI. Verify: `openspec validate add-demo-replay` passes.
- [ ] 5.2 Update README partner section (exchange, omnibus custody, why). Verify: README names Norvane Exchange and the custody stand-in.

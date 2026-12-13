# Tasks

## 1. Close the previous change

- [x] 1.1 Archive `add-vault-deposit-flow` after verifying the recorded run.

## 2. Exchange product

- [x] 2.1 Exchange shell: header, navigation (Earn and Assets working), demo account label, footer with Demo settings. Remove the Operations and Integration views. Verify: no technical panel in the customer UI.
- [x] 2.2 Earn page: product card read from chain, terms, "Why it is private", subscribe flow (amount → confirm → processing → submitted). Verify: the confirm button is disabled above the balance and when custody is offline.
- [x] 2.3 Assets page: balances and positions table; position detail with timeline and Privacy details linking real txs. Verify with the recorded run's tx hashes.
- [x] 2.4 Demo settings drawer (connect, prefund, reveal, fallback batch actions, export, reset) and an always-mounted KeeperWatcher. Verify: build passes and the drawer is reachable only from the footer.

## 3. Live verification **[waits for batch]**

- [ ] 3.1 One live subscription on Sepolia reaches Active, with the keeper steps recorded. Verify: exported run.json holds join, dispatch, finalize and claim for the new batch, and the finalize step has the batch total and the depositor count.

## 4. Docs

- [x] 4.1 README: partner, demo script outline, and "For engineers" (architecture, SDK calls, ACL table with the recorded checks, production checklist). Verify: every recorded tx hash is listed.
- [ ] 4.2 Update `add-demo-replay` to replay the exchange flow (Earn → processing → Pending → Active → Privacy details). Verify: `openspec validate add-demo-replay` passes.

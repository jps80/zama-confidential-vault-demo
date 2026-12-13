# Proposal: reframe-as-exchange-earn

## Why

The wallet framing put the user in front of every signature and every encrypted handle. In review it read as complex and unrealistic, and the step explorer gave the audience too much at once. An exchange is a stronger and more realistic partner for Confidential Vaults: its customers never sign anything, and what it needs to protect is the exchange's own flows (how much it allocates, when, into which vault) from competitors and front-runners. The partner changes from the fictional wallet "Quillow" to the fictional exchange **Norvane Exchange**.

## What Changes

- **Exchange shell**: a simulated exchange UI (header, account, Assets, Earn) for one fictional customer. The customer's internal balances live in a simulated ledger and are labelled as simulated. Every on-chain step stays real and is linked to its Sepolia transaction.
- **Earn catalogue**: "Confidential Vaults, powered by Zama", listing the vault read from chain, with what the customer gets and what stays private. No yield shown (testnet).
- **Explainer**: a "How Confidential Vaults work" section, with a four-step diagram (Subscribe → Batch → Vault → Shares) and a short table of what is public and what is not.
- **Customer flow**: Subscribe (amount, confirm) → "Pending batch" → "Active". No wallet vocabulary in the customer view.
- **Custody operations ("Behind the scenes")**: the exchange's operations view. One **omnibus** custody address signs every on-chain step. In the demo, MetaMask stands in for the exchange's custody signer (MPC/HSM in production), and the UI says so. The view shows four moments only (Prefund, Subscribe, Settle, Deliver & reconcile). For each moment it has a three-column table: **who signs**, **who can read**, **what is public**. The full per-handle ACL detail from `add-vault-deposit-flow` stays available one click away, for engineers only.
- **Integration tab**: an architecture diagram (exchange-built vs Zama-provided vs on-chain), the SDK 3.9.2 core calls behind each moment (`prepare*` methods for a custody pipeline), and a production checklist. This is where the exchange's engineers see how they would build it.
- **Honest caveats in the UI**: per-customer privacy is in the exchange's internal ledger, not on-chain. The batch total is decrypted publicly, so privacy also depends on sharing the batch with other depositors.
- The recorded Sepolia run from `add-vault-deposit-flow` is reused: the steps were signed by the author's account, which is now presented as the exchange's omnibus custody address.

Out of scope:
- A customer connecting their own Web3 wallet (self-custody model).
- Per-customer segregated on-chain addresses.
- Delegated decryption to a reporting or compliance service: verified in SDK 3.9.2 (`sdk.delegations.delegateDecryption`) and shown in the Integration checklist, not built.
- Redemption, vault groups, real yield, a backend or a real ledger.

## Capabilities

### New Capabilities
- `exchange-earn`: the customer-facing exchange experience — account, Earn catalogue, explainer, and the subscribe flow with its states.
- `integration-guide`: the Integration tab — architecture, SDK calls per moment, and production checklist.
- `custody-operations`: the exchange's operations view — omnibus custody signer, the four moments, the simplified access table, the drill-down to full ACL detail, and the stated caveats.

### Modified Capabilities
- (none yet) `vault-deposit`, `access-transparency` and `run-recording` are still in the unarchived change `add-vault-deposit-flow`. Their on-chain behaviour does not change. Only their presentation moves under `custody-operations`. Once that change is archived, any wording change to those specs is recorded as a MODIFIED delta.

## Impact

- UI rewrite of `src/app/page.tsx` and new components. `BalanceRow`, `FundCard`, `DepositCard`, `BatchList`, `RunPanel` and `AccessCard` are reworked or reused in the operations view.
- New `src/lib/ledger.ts` (simulated customer ledger, localStorage).
- `src/lib/catalogue.ts` reduced to four moments, with plain-language text written for an exchange.
- The run file format stays at schemaVersion 1 (the existing recorded run must keep loading).
- `add-demo-replay` must replay inside this exchange UI. Its proposal is updated before it is implemented.

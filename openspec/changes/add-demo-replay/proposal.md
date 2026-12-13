# Proposal: add-demo-replay

## Why

Reviewers and partner stakeholders must be able to follow the deposit without a wallet or Sepolia ETH, and without waiting an hour for a batch. The brief requires a demo mode that replays the author's own recorded Sepolia run step by step, not mock data, with every on-chain step linked to its transaction.

## What Changes

- A demo mode that loads the committed recorded run (`data/run-*.json`) with no wallet.
- Step-by-step playback (next / previous) inside the Norvane Exchange UI from `reframe-as-exchange-earn`: the customer view moves through Subscribe → Pending batch → Active, and the Operations view highlights the matching moment, with its real transactions.
- Each on-chain step links to its Sepolia transaction; waiting periods are shown with their real recorded duration.
- Public hosting on Vercel, with the demo reachable from the landing page.

Out of scope: editing or re-recording runs from the hosted app; showing live chain state in demo mode, except the optional check that each tx hash exists.

## Capabilities

### New Capabilities
- `demo-replay`: wallet-free, step-by-step replay of a recorded real run, with links to each transaction.

### Modified Capabilities
- (none)

## Impact

New route and a committed `public/run.json`. No new dependencies. Depends on the archived `add-vault-deposit-flow` (run file format) and on `reframe-as-exchange-earn` (exchange UI, four moments).

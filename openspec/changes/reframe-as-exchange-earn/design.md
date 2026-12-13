# Design: reframe-as-exchange-earn

## Context

`add-vault-deposit-flow` delivers a working confidential deposit on Sepolia, with a recorder. The author completed a full batch with it (join → dispatch → finalize → claim). This change keeps that on-chain engine and replaces the presentation. The partner becomes a fictional centralized exchange, Norvane Exchange, with an omnibus custody model.

## Goals / Non-Goals

**Goals:**
- A customer view a PM recognises as an exchange's Earn product.
- An operations view an exchange engineer recognises as their own integration: their custody signs, their backend reads.
- At most four explanatory moments. Full detail only on request.

**Non-Goals:**
- Realistic exchange features beyond Earn (trading and markets are static decoration at most).
- Netting many customers into one join (explained, not built).

## Decisions

### D1. Three views in one page, switched by tabs
"Customer", "Operations (behind the scenes)" and "Integration". The video follows the same order: the customer story, the same subscription from the exchange's side, then how to build it. Alternative: a split screen. Rejected: too dense for a recording at 1080p.

### D2. The simulated ledger drives the customer view; the chain drives the state
`ledger.ts` holds the customer's USDC balance (seeded at 1,000 simulated USDC) and positions `{ id, amount, batchRef?, state }`. A position's state is derived from the real batch (`useBatch`) once linked: `pending → dispatched → finalized+claimed`. The ledger never invents on-chain state.

### D3. Customer action → custody action, 1:1 in the demo
"Subscribe 25" debits the ledger, then calls the existing `useDeposit` with the custody signer (MetaMask), after the custody interstitial. A real exchange would net many subscriptions into one join per batch window. The operations view says so in one line.

### D4. Prefund is an operations step, not a customer step
Mint + shield (existing `FundCard`) moves to Operations as "Prefund the omnibus confidential balance". Customer deposits on an exchange are already internal, so the customer never sees mint or shield.

### D5. Reconcile = the exchange decrypts its own omnibus position
`BalanceRow` (permit + user decryption) moves to Operations as "Reconcile". The custody address is the only party with ACL on the omnibus balances, so only the exchange can read them, with its custody key's permit.

### D6. Four-moment catalogue
`catalogue.ts` gets a `MOMENTS` table: Prefund {mint, shield}, Subscribe {deposit}, Settle {dispatch, finalize}, Deliver & reconcile {claim, permit, reveal-*}. Each moment has `plain`, `whoSigns`, `whoCanRead`, `whatIsPublic`. The existing per-step `CATALOGUE` and `AccessCard` stay as the engineers' drill-down. Step text drops "you" in favour of "the exchange" / "custody".

### D7. Run file compatibility
No schema change. The existing run file's `sentBy: "user"` is displayed as "Exchange custody". The recorded run is reused as is.

### D8. Exchange visual identity
Dark header, dense numeric typography and green/red accents, as is common for exchanges. Desktop-first layout, since the video is recorded on desktop.

### D9. Integration snippets match the SDK, not the demo's browser code
The demo signs from the browser with React hooks. A real exchange would run `@zama-fhe/sdk` in Node with `node()` relayer transport, and send `prepare*` calls through its custody pipeline (the SDK's wallet & exchange tutorial points custodians to the Node backend and offline-signing guides). The snippets show that path, typechecked against 3.9.2. The UI says that the demo uses the browser equivalent.

## Risks / Trade-offs

- [The MetaMask prompt looks like a retail wallet] → Custody interstitial plus a persistent signer banner. The video narrates it once.
- [The audience assumes per-customer on-chain privacy] → Caveat shown in Operations, and in the explainer table.
- [The batch total reveals the exchange's amount when it is the only depositor] → Stated as a caveat. In the recorded run, check whether other depositors joined the same batch and say which case it was.
- [Simulated ledger mistaken for real data] → "Simulated account" label. All chain data is linked to Etherscan.

## Open Questions

- Did other depositors join the recorded batch? Answered from the run's batch id by reading `Joined` events for it.

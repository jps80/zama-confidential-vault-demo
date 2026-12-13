# Proposal: reframe-as-exchange-earn

## Why

The partner is a fictional centralized exchange, **Norvane Exchange**, that offers its customers stablecoin yield through Zama Confidential Vaults. The demo is shown to the partner in 5 to 10 minutes, so the app must look and behave like a real exchange's product, not like a technical console. The technical explanation (who signs, who can access and decrypt each encrypted value) is given in the video narration, over the real product and its transactions, and in the README for engineers.

A first iteration added "Operations" and "Integration" tabs. In review they broke the realism and could not be presented in the time available, so this change removes them.

## What Changes

- **Exchange app only.** Norvane header and navigation, with Assets and Earn as working pages. Markets and Trade are visible but inactive.
- **Assets**: the customer's USDC balance (simulated ledger, labelled) and Earn positions.
- **Earn**: the "Confidential USDC Vault · powered by Zama" product, with terms, a short "Why it is private" note, and the subscribe flow (amount → confirm → processing → submitted).
- **Position detail**: a status timeline (Subscribed → In batch → Settled → Active) driven by the real batch, the shares allocated, and a customer-facing **Privacy details** block with links to the real transactions.
- **Demo settings**: a discreet footer drawer for the presenter: connect the custody signer, prefund, reveal omnibus balances, fallback batch actions, export the run, reset the demo account. It is not part of the customer product.
- MetaMask stands in for the exchange's omnibus custody signer. The processing screen says the exchange is placing the order from its custody.
- The Operations and Integration tabs are removed. Their content (architecture, SDK calls per step, ACL table, production checklist) moves to the README.

Out of scope: a customer connecting their own wallet, per-customer on-chain addresses, delegated decryption, redemption, and real yield.

## Capabilities

### New Capabilities
- `exchange-earn`: the realistic exchange experience. It covers assets, the Earn product, the subscribe flow, positions with real batch status, privacy details, and the presenter's demo settings.

### Modified Capabilities
- `access-transparency`: per-step technical access cards are no longer part of the product UI. The explanation moves to the position's privacy details (in customer language) and to the README (engineering detail).

## Impact

- `src/app/page.tsx` is rewritten; `components/ops/*` and `components/integration/*` are removed, and so are `AccessCard` and `MomentsPanel`.
- `BalanceRow`, `FundCard` and `BatchList` move into the demo settings drawer. Keeper discovery moves into an always-mounted watcher, so the recorder keeps working.
- `ledger.ts` stores the join transaction of each position.
- The run file stays at schemaVersion 1.
- The README gains a "For engineers" section.

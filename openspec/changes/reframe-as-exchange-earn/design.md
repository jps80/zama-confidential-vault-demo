# Design: reframe-as-exchange-earn

## Context

The on-chain engine from `add-vault-deposit-flow` works: a full batch was completed on Sepolia (batch #692). This change wraps it in a realistic exchange product for a 5 to 10 minute partner demo.

## Goals / Non-Goals

**Goals:** look and feel of a real exchange Earn product; a subscription that runs end to end on Sepolia; customer-language privacy details linked to real transactions.

**Non-Goals:** operations consoles, integration diagrams or engineering panels in the UI (they live in the README and the narration).

## Decisions

### D1. Two working pages: Earn and Assets
Earn is the landing page: the product and the subscribe flow. Assets shows the balance and the positions table. A row opens the position detail. Markets and Trade are inactive navigation items, for realism only.

### D2. Simulated ledger, real chain
`ledger.ts` holds the customer's USDC (seeded at 1,000) and positions. Each position stores the join tx and its batch. The position status is derived from `useBatch` plus the batcher's `Claimed` event. Shares are allocated as deposit × rate / 10^decimals, which is how the batcher computes them.

### D3. Custody signer in a demo settings drawer
MetaMask stands in for the omnibus custody signer. The presenter connects it in a footer "Demo settings" drawer before the demo. The same drawer holds prefund (mint + shield), the omnibus balance reveal, fallback batch actions and the run export. The customer UI never mentions a wallet. The processing screen says "Norvane is placing your order from its custody", which is what happens.

### D4. Recording keeps working without the operations view
A `KeeperWatcher` mounted at the root watches every stored batch and records keeper dispatch, finalize and claim from the batcher's events, as `BatchList` did before.

### D5. Engineering content moves to the README
The architecture, the SDK 3.9.2 core calls per step (typechecked earlier in this change), the ACL table with the on-chain check results of the recorded run, and the production checklist.

## Risks / Trade-offs

- [The MetaMask prompt during the subscription] → Shown behind the processing screen. The narration explains it in one sentence.
- [The engineering explanation is no longer on screen] → The video narration covers sender, access and decryption per step, using the position detail and Etherscan. The README holds the full detail.

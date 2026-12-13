# Proposal: add-demo-replay

## Why

The brief asks for a hosted demo mode that works without a wallet and replays the author's own Sepolia run step by step, linking each on-chain step to its transaction. The video must also make clear, for every step, who sent the transaction, who has access to each encrypted value and through which grant, and who can decrypt it, how and when.

The live app is deliberately a realistic exchange product, so it does not show any of this. The guided replay is where Zama's contribution becomes visible without breaking the product: the exchange screen as the customer saw it, next to a short "under the hood" card per step.

## What Changes

- A `/demo` route that needs no wallet. It loads the committed recorded run (`data/run-*.json`) and walks through it scene by scene (next / previous, keyboard arrows).
- Each scene has two parts:
  - **Left: the customer's screen at that moment.** Product, subscription, position status: Processing → Pending → Settling → Active.
  - **Right: an "Under the hood" card.** It says who signed (Norvane custody or Zama's keeper), who can see the value, and what Zama's technology did, with the transaction link. It also has an expandable "Access control on-chain" table with the ACL checks recorded in the run (verified against the ACL contract on Sepolia).
- An intro scene (the problem: public vaults expose the exchange's flows) and a closing scene ("What Zama added", four points).
- Waiting time between steps is shown from the recorded timestamps, not simulated.
- A link to the replay from the app's footer.
- Hosting on Vercel (free tier).

Out of scope: editing or re-recording runs from the hosted app; live chain reads in the replay.

## Capabilities

### New Capabilities
- `demo-replay`: wallet-free, step-by-step guided replay of a recorded real run inside the exchange UI, with the under-the-hood explanation and links to each transaction.

### Modified Capabilities
- (none)

## Impact

New `/demo` route, `src/lib/replay.ts` (scene builder and texts) and replay components. No new dependencies. The redundant custody claim of the 13 Dec run (an app bug, since fixed) is left out of the scenes and listed in a footnote with its transaction.

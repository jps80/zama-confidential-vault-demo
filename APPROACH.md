# Approach

## How I worked

- **Spec-driven development with OpenSpec.** Every change started as a proposal with specs, a design and tasks. I approved each proposal before any code was written. The changes are in `openspec/`:
  1. `add-vault-deposit-flow`: the on-chain flow and the recorder.
  2. `reframe-as-exchange-earn`: the partner moved from a wallet to an exchange.
  3. `add-demo-replay`: the guided replay that works without a wallet.
  4. `add-visibility-and-multi-exchange`: what the public sees compared with what the exchange sees.
  5. `two-exchanges-with-backoffice`: two exchanges, each with a customer app and a back-office.
- **Real transactions on Sepolia.** I sent every on-chain step from my own MetaMask accounts. One account stands in for each exchange's custody. The demo mode replays these recorded runs, with a link to each transaction.

## The hardest part: designing the demo

The integration itself was not the hard part. The hard part was designing a demo that shows the functionality and its value to everyone involved: product managers, business stakeholders and engineers.

- **Real and close to production.** I wanted the demo to run on real Sepolia transactions, and still show how Zama's solution would work in an almost real environment. A technical console proves that the flow works, but it does not show the value for the business.
- **Several iterations.** My first version was a self-custody wallet. It was correct, but too technical and not realistic for a partner session. I then moved to a centralized exchange with omnibus custody, which is a more realistic buyer. Its own flows (how much it moves, when, and into which vault) stay private from competitors and front-runners.
- **Making the value visible.** The final version has two fictional exchanges, Norvane and Kestrel, using the same confidential vault and even the same batch. Each one has:
  - a **customer app**, where nothing technical is shown;
  - a **back-office**, where the exchange's staff see their own positions decrypted, while the other exchange's entry in the same batch stays encrypted and the ACL contract confirms "no access".
  - The guided replay in `/demo` explains every step in plain language: who signed the transaction, who can see each value and who can decrypt it.
- **Being honest about the limits.** Some limits are shown openly in the demo and the README. The batch total is public, and with only two participants each exchange can work out the other's amount. Privacy grows with the number of participants.

## Product feedback

- **Integration was relatively easy.** With the help of AI, integrating the Zama SDK took a small part of the total time. Most of the work was on the product experience, not on the integration. The vault itself is an ordinary ERC-4626 vault, and Zama adds the confidential layer in front of it. This means a partner such as an exchange can add confidential yield without breaking its existing services or applications. It keeps its custody, its ledger and its customer experience, and adds a few SDK calls.
- **One thing that would help.** Following a batch from the outside (when it closes and what total was settled) took extra work. A simple way to read the settled batch from the SDK would make demos, dashboards and reporting easier for partners.

## AI assistance

- **How I used it.** I used Claude as a pair developer inside the repository. It read the Zama SDK at tag `v3.9.2` and the OpenZeppelin confidential contracts, wrote the OpenSpec artifacts and the code, and checked every claim about access control against the contract source. The app then checked these claims again against the ACL contract on Sepolia. I approved each proposal, ran every on-chain step from my own MetaMask, and decided the product direction.
- **One thing the AI got wrong.** In the first version, the app offered a "claim shares" button after Zama's keeper had already claimed the shares for me. I clicked it and sent a redundant transaction (`0x1c99a5a19dd832bfa5cb1a82bd4de47387fadb8ee73261f05367056e48689564`). It did no harm, but it should not have been possible. The fix uses the batcher's `Claimed` event as the source of truth. Other smaller mistakes I found during testing:
  - It assumed the batcher got only temporary access to the deposited amount. In fact the contract gives it permanent access.
  - Right after a transaction, it read data from a public RPC node that was not yet up to date. The app now reads the data at the exact block of the transaction.
  - In the replay, it showed the exchange's total share balance as if it were the shares from one batch.

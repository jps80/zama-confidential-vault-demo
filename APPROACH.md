# Approach

> Draft — to be reviewed and rewritten in my own words before submission.

## How I worked

- **Spec-driven development with OpenSpec.** Every change started as a proposal with specs, a design and tasks. I approved each proposal before any code was written. Three changes, in order:
  1. `add-vault-deposit-flow`: the on-chain flow and the recorder.
  2. `reframe-as-exchange-earn`: the partner moved from a wallet to an exchange, and the UI from a technical console to a realistic product.
  3. `add-demo-replay`: the wallet-free guided replay.
- **The partner changed halfway.** I started with a self-custody wallet. In review it read as unrealistic and too technical for a 5 to 10 minute partner session. An exchange with omnibus custody is a more realistic buyer, and it makes the value of confidentiality clearer: its own flows stay private from competitors and front-runners. The explanation of signers, access control and decryption moved out of the product UI and into the guided replay and the README.
- **Time.** The batches were faster than expected: about 15 minutes from join to delivered shares on Sepolia. Most of the time went into the two reframes of the UI, not into the integration itself.

## Product feedback

**The settlement of a batch is hard to observe from outside.**

- **What happened.** To show "only the batch total is made public", I wanted to read the cleartext total of my batch. `BatchFinalized` emits only the exchange rate. The total is an argument of `dispatchBatchCallback`, and on Sepolia the keeper sends that call inside a Multicall3 `aggregate3`. So decoding the settlement transaction found nothing. I only understood it by looking at the transaction on Etherscan, and then had to decode the multicall by hand.
- **What I would change.** Either emit the cleartext total in `BatchFinalized`, or expose it in the SDK, for example as a field of a finalized `Batch` from `readBatch`, with the settlement transaction hash. I would also add one line to the vault docs saying that keepers batch their calls through Multicall3.

## AI assistance

- **How I used it.** I used Claude as a pair developer inside the repository. It read the SDK at tag `v3.9.2` and the OpenZeppelin confidential contracts, wrote the OpenSpec artifacts and the code, and typechecked the SDK snippets against 3.9.2. It checked every ACL claim against the contract source, and the app checked those claims again against the ACL contract on Sepolia: 20 out of 20 matched. I reviewed and approved each proposal, ran every on-chain step from my own MetaMask, and steered the product direction twice.
- **One thing it got wrong.** The first version of the app offered a "claim shares" button whenever the SDK listed `claim` as an available action. The keeper had already claimed my batch, but my decrypted remaining deposit had not refreshed yet. So the app still offered the button, and I sent a redundant claim transaction (`0x1c99a5a19dd832bfa5cb1a82bd4de47387fadb8ee73261f05367056e48689564`). It succeeded and most likely moved zero shares. The fix uses the batcher's `Claimed` event for the account as the source of truth. Two smaller ones:
  - It assumed the batcher received only a transient ACL grant on the joined amount. The contract source shows `ERC7984._update` gives it a persistent `allow`.
  - It did not anticipate that the keeper settles through Multicall3, so the first run lost the batch total.

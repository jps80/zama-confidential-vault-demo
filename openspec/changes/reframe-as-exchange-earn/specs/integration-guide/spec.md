# Spec Delta

## Purpose
Shows an exchange's engineers how Confidential Vaults plug into their stack: what they build, what Zama provides, and the few SDK calls behind each moment, as they would run server-side with their own custody.

## ADDED Requirements

### Requirement: Integration architecture
An "Integration" tab SHALL show an architecture diagram with the exchange's components (customer app, Earn service, internal ledger, custody signer, Zama SDK in a Node backend), Zama's components (relayer, KMS threshold network, FHE coprocessors), and the on-chain contracts (confidential asset wrapper, deposit batcher, ERC-4626 vault, confidential share token, ACL). Each flow arrow SHALL be labelled with what crosses it.

#### Scenario: Reader identifies responsibilities
- **WHEN** a reader opens the Integration tab
- **THEN** each component is marked as built by the exchange, provided by Zama, or on-chain

### Requirement: SDK calls per moment
For each of the four moments, the tab SHALL show the SDK 3.9.2 core call a backend would make, using `prepare*` methods that return calls for the exchange's own custody pipeline, and SHALL link to the transaction of the recorded run that this call produced.

#### Scenario: Subscribe snippet
- **WHEN** the Subscribe moment is shown
- **THEN** it shows `vaults.prepareDeposit(VAULT, { account: OMNIBUS, amount }, { skipBalanceCheck: true })` with a note that the calls are sent from the omnibus address in order, because the encryption proof is bound to it

### Requirement: Production checklist
The tab SHALL list what changes for production: relayer API key, persistent SDK storage, custody signing through prepared calls, netting customer subscriptions per batch window, and optional delegated decryption for a reporting or audit service (`sdk.delegations.delegateDecryption`).

#### Scenario: Checklist visible
- **WHEN** the tab is shown
- **THEN** each checklist item names the SDK feature or setting it depends on

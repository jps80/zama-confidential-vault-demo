# Spec Delta

## Purpose
Lets anyone, with no wallet, walk through the author's real Sepolia subscription as Norvane's customer saw it, alongside what Zama's technology did at each step, using only recorded data linked to real transactions.

## ADDED Requirements

### Requirement: Replay real recorded data
The demo mode SHALL render only data from the committed run file recorded on Sepolia. It SHALL NOT generate on-chain values. Customer-side amounts SHALL be derived from the run, such as the deposit from the omnibus balance before and after the join.

#### Scenario: Open without a wallet
- **WHEN** a visitor opens `/demo` with no wallet installed
- **THEN** the intro scene is shown and no connection is requested

### Requirement: Guided scenes
The replay SHALL present ordered scenes: intro, prefund, subscribe, wait for batch, batch closed, settlement, shares delivered, reconcile, and what Zama added. The visitor SHALL move forward and back with buttons and arrow keys.

#### Scenario: Advance
- **WHEN** the visitor presses the right arrow
- **THEN** the next scene is shown with its customer screen and its under-the-hood card

### Requirement: Under-the-hood card
Each on-chain or decryption scene SHALL state, in plain language, who signed, who can see the value, and what Zama's technology did. It SHALL link to the transaction, and SHALL offer the recorded ACL checks in an expandable table.

#### Scenario: Subscribe scene
- **WHEN** the subscribe scene is shown
- **THEN** the card says the order was signed by Norvane's custody, that only Norvane can read the amount, that the amount was encrypted before leaving the exchange and added to the batch without being decrypted, and it links the join transaction

#### Scenario: Keeper scene
- **WHEN** the settlement scene is shown
- **THEN** the card names Zama's keeper as the sender, says the batch total was decrypted by the threshold KMS with a proof checked on-chain, and links the settlement transaction

### Requirement: Truthful waits
The replay SHALL show the real recorded time between the join and each batch step.

#### Scenario: Waiting scene
- **WHEN** the wait scene is shown
- **THEN** it states the recorded minutes between the join and the dispatch

### Requirement: Omitted steps are disclosed
Any recorded on-chain step left out of the scenes SHALL be listed with its transaction and the reason.

#### Scenario: Redundant claim
- **WHEN** the replay reaches the closing scene
- **THEN** a footnote lists the redundant custody claim and its transaction

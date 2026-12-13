# run-recording Specification

## Purpose

Captures the author's real Sepolia run so that the demo mode can replay real data, step by step, with every on-chain step linked to its transaction.

## Requirements

### Requirement: Record every step
The app SHALL append a record for every step of a live run: step kind, timestamp, transaction hash and block (if on-chain), sender, contract, batch id, encrypted handles involved, ACL check results, and the content of the access card.

#### Scenario: On-chain step
- **WHEN** a transaction for a step is mined
- **THEN** a record with its hash, block number and sender is appended

#### Scenario: Off-chain step
- **WHEN** the user signs a decryption permit or reveals a balance
- **THEN** a record without a transaction hash is appended, marked off-chain

#### Scenario: Step sent by someone else
- **WHEN** the keeper dispatches, finalizes or claims the user's batch
- **THEN** the app finds that transaction from the batcher's events and appends it with the keeper as sender

### Requirement: Revealed values only by consent
The recorder SHALL store a decrypted cleartext only if the user revealed it during the run, and SHALL never store keys, permits or signatures.

#### Scenario: Export contents
- **WHEN** the run file is exported
- **THEN** it holds no private key, transport key, permit or signature

### Requirement: Export and persistence
The run SHALL survive a reload and SHALL be exportable as a versioned JSON file that the demo mode can load.

#### Scenario: Export
- **WHEN** the user exports the run
- **THEN** a JSON file with a schema version, chain id, SDK version, contract addresses and the ordered steps is downloaded

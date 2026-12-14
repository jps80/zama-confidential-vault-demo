# Spec Delta

## Purpose
The exchange's own console, where its staff see what Zama's technology gives them, and that they can see only their own data.

## ADDED Requirements

### Requirement: Back-office per exchange
Each exchange SHALL have a back-office at `/<exchange>/admin` showing:
- the custody signer;
- the treasury, with its confidential balances decrypted only on request with the exchange's own permit;
- the vault's live public state;
- the batches the exchange joined;
- its customer positions;
- its on-chain activity.

#### Scenario: Open the back-office
- **WHEN** staff open `/norvane/admin` with Norvane's custody connected
- **THEN** all sections load, and decrypting the treasury asks for one signature

### Requirement: Isolation proven on-chain
For each batch, the back-office SHALL list every participant from public `Joined` events. The exchange's own entries SHALL be decryptable. Other participants' entries SHALL show as encrypted, with a live ACL check proving that this exchange's address has no access.

#### Scenario: Shared batch
- **WHEN** Norvane and Kestrel joined the same batch and Norvane's back-office is open
- **THEN** Norvane's entry can be decrypted, and Kestrel's entry shows "No access", with the ACL check result

### Requirement: Reconciliation
The back-office SHALL compare the sum of customer positions in the ledger with the exchange's decrypted on-chain share balance.

#### Scenario: Reconcile
- **WHEN** staff decrypt the share balance
- **THEN** the ledger total and the on-chain total are shown side by side

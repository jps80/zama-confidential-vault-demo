# Spec Delta

## Purpose
The exchange's side of the same flow: one omnibus custody address signs each on-chain step, and the operations view explains, in four moments, who signs, who can read, and what is public.

## ADDED Requirements

### Requirement: Omnibus custody signer
Every on-chain step initiated by the exchange SHALL be signed by a single custody address. The UI SHALL state that MetaMask stands in for the exchange's custody signer in this demo.

#### Scenario: Signer banner
- **WHEN** the operations view is shown
- **THEN** it shows the custody address with "Custody signer — demo: MetaMask · production: your MPC/HSM custody"

#### Scenario: Customer action needs a signature
- **WHEN** a customer subscription triggers an on-chain join
- **THEN** the app shows "Exchange custody is approving this transaction" before the wallet prompt, so the prompt reads as an operations approval, not a customer action

### Requirement: Four moments
The operations view SHALL group the flow into four moments: Prefund (mint and shield into the omnibus confidential balance), Subscribe (join the batch), Settle (dispatch and finalize), and Deliver & reconcile (claim, and the exchange decrypting its omnibus position). Each moment SHALL link to its real transactions.

#### Scenario: Moment with keeper transactions
- **WHEN** Settle is shown
- **THEN** it lists the dispatch and finalize transactions with their real sender, marked as sent by the keeper (not the exchange) when that is the case

### Requirement: Simplified access table
Each moment SHALL show a three-column table — who signs, who can read, what is public — in plain language, with no handle values by default.

#### Scenario: Subscribe moment
- **WHEN** the Subscribe moment is shown
- **THEN** the table says: signed by the exchange's custody; readable by the exchange only; public: that the exchange joined this vault's batch, but not the amount

#### Scenario: Settle moment
- **WHEN** the Settle moment is shown
- **THEN** the table says that the batch total, across all depositors, becomes public so it can be paid into the vault, and that no individual amount does

### Requirement: Detail on demand for engineers
Each moment SHALL offer a drill-down that shows, for each step, the contract call, the encrypted values with their ACL grants from contract source, and the on-chain ACL verification results.

#### Scenario: Drill-down closed by default
- **WHEN** the operations view opens
- **THEN** no handle or ACL grant table is visible until the reader opens the detail

### Requirement: Stated caveats
The operations view SHALL state that per-customer privacy is kept in the exchange's internal ledger, not on-chain, and that the public batch total reveals the exchange's amount if it is the only depositor in that batch.

#### Scenario: Caveats visible
- **WHEN** the operations view is shown
- **THEN** both caveats are visible without opening any detail

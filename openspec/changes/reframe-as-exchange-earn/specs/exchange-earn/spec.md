# Spec Delta

## Purpose
The customer side of Norvane Exchange's Earn product: a customer subscribes to a Zama confidential vault in a few clicks, without wallets, keys or encrypted values in view.

## ADDED Requirements

### Requirement: Exchange account with a simulated ledger
The app SHALL show one fictional customer account with internal balances held in a simulated ledger, and SHALL label those balances as simulated.

#### Scenario: Customer opens the app
- **WHEN** the app loads
- **THEN** it shows the Norvane Exchange header, the customer's USDC balance and Earn positions, with a visible "simulated account" label

#### Scenario: Ledger survives reload
- **WHEN** the page is reloaded
- **THEN** the customer's balances and positions are unchanged

### Requirement: Earn catalogue of confidential vaults
The Earn page SHALL list the confidential vault read from chain under "Confidential Vaults, powered by Zama". For each vault it SHALL show the asset, the share token, what the customer gets, and what stays private. It SHALL NOT show a yield figure.

#### Scenario: Vault listed
- **WHEN** the customer opens Earn
- **THEN** the vault's name and its asset and share symbols, read from chain, are shown with a "Subscribe" action

### Requirement: Confidential Vaults explainer
The app SHALL include a "How Confidential Vaults work" section with four steps (Subscribe, Batch, Vault, Shares) and a table of what is public and what is private, written for non-engineers.

#### Scenario: Business reader
- **WHEN** a reader opens the explainer
- **THEN** each of the four steps is described in one or two plain sentences, with no handle, ACL or contract name

### Requirement: Subscribe flow
The customer SHALL subscribe by entering an amount and confirming. The subscription SHALL move through "Pending batch" and "Active" as the real on-chain batch moves, and the customer view SHALL NOT use wallet vocabulary.

#### Scenario: Valid subscription
- **WHEN** the customer subscribes an amount within their simulated balance
- **THEN** the ledger moves that amount into a pending position, and the custody operations view starts the matching on-chain join

#### Scenario: Amount above balance
- **WHEN** the amount exceeds the customer's simulated USDC balance
- **THEN** the subscribe button is disabled with the reason shown

#### Scenario: Batch settles
- **WHEN** the on-chain batch is claimed to the omnibus address
- **THEN** the position shows "Active", with the shares credited in the ledger

#### Scenario: Batch canceled
- **WHEN** the on-chain batch is canceled and the deposit taken back
- **THEN** the position is removed and the amount is returned to the customer's USDC balance

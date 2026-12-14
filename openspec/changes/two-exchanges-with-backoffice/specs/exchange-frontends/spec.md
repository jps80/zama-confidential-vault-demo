# Spec Delta

## Purpose
Two believable exchange products, each letting its own customers earn through the same Zama confidential vault.

## ADDED Requirements

### Requirement: Two branded exchanges
The app SHALL offer two exchanges with distinct names, logos and visual themes, at `/norvane` and `/kestrel`. Each SHALL have its own simulated customer and ledger.

#### Scenario: Switching exchange
- **WHEN** a visitor opens `/kestrel` after `/norvane`
- **THEN** a visually different exchange is shown, with its own customer, balance and positions

### Requirement: Customer actions
Each customer app SHALL let the customer:
- subscribe an amount to the confidential USDC product;
- cancel a subscription whose batch has not been sent;
- redeem an active position.

Orders SHALL be placed only when that exchange's custody account is connected.

#### Scenario: Wrong custody connected
- **WHEN** the connected account is not this exchange's custody
- **THEN** the customer actions are unavailable, and the back-office says which account to connect

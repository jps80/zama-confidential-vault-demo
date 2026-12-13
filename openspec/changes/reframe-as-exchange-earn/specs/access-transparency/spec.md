# Spec Delta

## Purpose
Where the access model is explained after the reframe: in customer language inside the product, and in engineering detail in the README.

## MODIFIED Requirements

### Requirement: Plain-language mode
The product SHALL explain access in customer language only, in a position's Privacy details. Engineering detail (sender per step, ACL grant per encrypted value, on-chain verification, decryption path) SHALL be documented in the README with the recorded transactions, and is not part of the product UI.

#### Scenario: Business reader
- **WHEN** a customer opens a position's Privacy details
- **THEN** they read who can see the amount, who placed the order and what is public, with no handle, ACL or contract name

#### Scenario: Engineer
- **WHEN** an engineer reads the README
- **THEN** each recorded step lists its sender, the encrypted values it touched, the ACL grants from contract source, and the on-chain ACL check results

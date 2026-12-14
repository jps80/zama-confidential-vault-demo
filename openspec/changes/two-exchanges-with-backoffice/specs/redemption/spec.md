# Spec Delta

## Purpose
Customers can get their money back: before the batch closes, or after it settled.

## ADDED Requirements

### Requirement: Cancel before dispatch
A pending subscription whose batch has not been dispatched SHALL be cancellable. The exchange quits the batch, and the customer's balance is credited back.

#### Scenario: Cancel
- **WHEN** the customer cancels a pending subscription and the batch allows quit
- **THEN** the quit transaction is sent from custody, and the position shows "Cancelled" with the amount returned

### Requirement: Redeem through the redeem batch
An active position SHALL be redeemable. The exchange joins the redeem batch with the position's shares, encrypted. When the redeem batch settles and is claimed, the customer is credited the USDC value at the batch rate.

#### Scenario: Redeem
- **WHEN** the customer redeems an active position
- **THEN** the position shows "Redeeming", and later "Redeemed", with the USDC credited once the redeem batch is claimed

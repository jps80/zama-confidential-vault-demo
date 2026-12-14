# Spec Delta

## Purpose
Lets the presenter put more than one exchange in the same batch with real transactions, to show that each one stays private.

## ADDED Requirements

### Requirement: Norvane custody address
The app SHALL treat one address as Norvane's custody (`NEXT_PUBLIC_NORVANE_CUSTODY`, defaulting to the recorded account). Customer subscriptions SHALL only be placed when that address is connected.

#### Scenario: Other account connected
- **WHEN** a different account is connected and the customer tries to subscribe
- **THEN** subscribing is unavailable and Demo settings says to switch to Norvane's custody account

### Requirement: Join as another exchange
Demo settings SHALL offer, for any connected account other than Norvane's, a panel to name the exchange, prefund it, and join the open deposit batch with an encrypted amount. The panel SHALL show the open batch id and its earliest dispatch time.

#### Scenario: Second exchange joins the same batch
- **WHEN** the presenter joins with a second account before the open batch is dispatched
- **THEN** the join is recorded for that account, its name is stored for that address, and it lands in the same batch as Norvane's order

### Requirement: Names travel with the run
Exported runs SHALL include the stored participant names, so that the replay can label participants.

#### Scenario: Export
- **WHEN** Norvane's run is exported
- **THEN** the file holds a `labels` map from address to exchange name

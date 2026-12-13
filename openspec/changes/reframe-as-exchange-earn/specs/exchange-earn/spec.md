# Spec Delta

## Purpose
Norvane Exchange's Earn product as its customers would use it: subscribe to a Zama confidential vault in a few clicks, follow the position, and see in plain language what stays private.

## ADDED Requirements

### Requirement: Realistic exchange shell
The app SHALL look like an exchange: brand header, navigation (Markets, Trade, Earn, Assets) and a signed-in customer. Only Earn and Assets SHALL be interactive. No technical tab or console SHALL be part of the customer UI.

#### Scenario: Customer opens the app
- **WHEN** the app loads
- **THEN** the Earn page is shown under the Norvane header, with no wallet prompt and no technical panel

### Requirement: Simulated customer ledger
The customer's balances and positions SHALL live in a simulated ledger, labelled "Demo account", and SHALL survive a reload.

#### Scenario: Reload
- **WHEN** the page is reloaded
- **THEN** balances and positions are unchanged

### Requirement: Earn product and subscription
The Earn page SHALL present the confidential vault read from chain as a product with its terms and a short note on why it is private. The customer SHALL subscribe by entering an amount, confirming, and seeing a processing screen while the exchange places the order from its custody.

#### Scenario: Valid subscription
- **WHEN** the customer confirms an amount within their balance
- **THEN** the balance is debited, a processing screen says Norvane is placing the order from its custody, and the position appears as "Pending"

#### Scenario: Above balance
- **WHEN** the amount exceeds the balance
- **THEN** the confirm button is disabled with "Insufficient balance"

#### Scenario: Order fails before reaching the chain
- **WHEN** the custody signature is rejected or the transaction fails
- **THEN** the debit is reversed and the customer sees the order as failed

#### Scenario: Custody unavailable
- **WHEN** no custody signer is connected
- **THEN** subscribing is disabled with "Subscriptions temporarily unavailable"

### Requirement: Position status from the real batch
Each position SHALL show a timeline (Subscribed, In batch, Settled, Active) driven by the on-chain batch. When the batch is claimed, the position SHALL become Active with its shares allocated at the batch's exchange rate.

#### Scenario: Batch settles
- **WHEN** the batch is finalized and the shares are claimed to the omnibus address
- **THEN** the position shows Active and its share amount

#### Scenario: Batch canceled
- **WHEN** the batch is canceled
- **THEN** the position shows Returned and the amount is credited back

### Requirement: Privacy details
The position detail SHALL include a Privacy details block in customer language: the amount is encrypted on-chain and visible only to Norvane; Norvane placed the order from its custody; only the batch total, across all subscribers, is made public. It SHALL link to the real join transaction and, once settled, to the settlement transaction.

#### Scenario: Active position
- **WHEN** the customer opens an active position
- **THEN** Privacy details show both transaction links

### Requirement: Presenter demo settings
A discreet "Demo settings" control in the footer SHALL open a drawer with: connect the custody signer, prefund, reveal omnibus balances, fallback batch actions, export the run, and reset the demo account. It SHALL NOT appear in the main navigation.

#### Scenario: Preparing the demo
- **WHEN** the presenter opens Demo settings and connects MetaMask
- **THEN** the custody address is shown and subscriptions become available

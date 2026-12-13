# vault-deposit Specification

## Purpose

Lets a Quillow Wallet user put stablecoins into a Zama confidential vault on Sepolia and receive confidential vault shares, without the deposit amount ever appearing in cleartext on-chain.

## Requirements

### Requirement: Wallet connection on Sepolia
The app SHALL connect an injected EIP-1193 wallet and SHALL require Sepolia (chainId 11155111) before any write.

#### Scenario: Wrong network
- **WHEN** the connected wallet is on another chain and the user starts any write
- **THEN** the app prompts a switch to Sepolia and sends nothing until the switch succeeds

#### Scenario: Reads before connecting
- **WHEN** no wallet is connected
- **THEN** the vault name, asset and share symbols and the open batch's earliest dispatch time are still shown

### Requirement: Funding with test tokens
The app SHALL let the user mint the vault's mock underlying stablecoin and shield it into the vault's confidential asset, and SHALL state before sending that the shielded amount is public on-chain.

#### Scenario: Mint then shield
- **WHEN** the user requests funds
- **THEN** the app mints the underlying to the user, then shields that amount into the confidential asset, and reports each transaction separately

#### Scenario: Shield fails after mint
- **WHEN** the mint succeeds and the shield fails
- **THEN** the app says the mint went through, so the user does not mint again by mistake

### Requirement: Confidential balance is revealed only on request
The app SHALL show confidential balances as hidden until the user clicks to reveal them, and SHALL obtain the cleartext only through the user's own signed decryption permit.

#### Scenario: First reveal
- **WHEN** the user clicks reveal for the first time
- **THEN** the wallet asks for one EIP-712 signature (no transaction, no gas) and the balance is shown

#### Scenario: Later reveal
- **WHEN** a valid permit already covers the token
- **THEN** the balance is revealed without a new signature

### Requirement: Confidential deposit into a batch
The app SHALL encrypt the deposit amount in the browser and join the vault's open deposit batch in a single transaction. It SHALL store the resulting batch reference so the deposit survives a reload.

#### Scenario: Valid deposit
- **WHEN** the user enters an amount no greater than their confidential balance and confirms
- **THEN** one transaction is sent, the amount is not visible in its calldata or events, and the app shows the deposit as "queued" with its batch id

#### Scenario: Amount above balance
- **WHEN** the entered amount exceeds the revealed confidential balance
- **THEN** the deposit button is disabled with the reason shown

#### Scenario: Join mined but not confirmed by the app
- **WHEN** the join transaction is mined but the app cannot confirm the batch
- **THEN** the app does not offer a plain retry and shows the transaction hash

#### Scenario: Paused vault
- **WHEN** no batcher of the vault takes joins
- **THEN** deposits are disabled and the app says the vault takes no joins

### Requirement: Batch tracking
The app SHALL show each stored batch in one of the states pending, dispatched, finalized or canceled, and SHALL refresh it while it is pending or dispatched.

#### Scenario: Pending
- **WHEN** the batch is pending
- **THEN** the app shows "queued" and the earliest dispatch time worded as "at the earliest", and offers cancel (quit) if allowed

#### Scenario: Dispatched
- **WHEN** the batch is dispatched
- **THEN** the app shows "processing" and explains that only the batch total is being decrypted

#### Scenario: Finalized
- **WHEN** the batch is finalized
- **THEN** the app shows the exchange rate and "ready", and offers claim if the keeper has not claimed yet

#### Scenario: Canceled
- **WHEN** the batch is canceled
- **THEN** the app offers to get the deposit back (quit)

### Requirement: Fallback batch actions
The app SHALL offer dispatch, finalize, claim and quit only when the batch's current available actions include them, and SHALL label them as fallbacks for a late keeper.

#### Scenario: Keeper is late
- **WHEN** a pending batch is past its earliest dispatch time and lists dispatch as an action
- **THEN** the user can dispatch it from the app, and the transaction is recorded as sent by the user, not the keeper

### Requirement: Receiving vault shares
After the batch is claimed, the app SHALL let the user reveal their confidential share balance.

#### Scenario: Shares received
- **WHEN** the batch is finalized and claimed
- **THEN** the user can reveal a non-zero share balance, and the deposit entry leaves the in-progress list once its remaining deposit decrypts to zero

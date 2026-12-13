# Spec Delta

## Purpose
Lets anyone walk through the author's real Sepolia deposit, step by step, without a wallet, using only recorded data linked to real transactions.

## ADDED Requirements

### Requirement: Replay real recorded data
Demo mode SHALL render only data from the committed run file recorded on Sepolia, and SHALL never generate values.

#### Scenario: Open demo without a wallet
- **WHEN** a visitor with no wallet opens the demo
- **THEN** the first recorded step is shown with no connection prompt

### Requirement: Step-by-step navigation
Demo mode SHALL let the visitor move forward and back one step at a time, inside the exchange UI, showing for each step the customer state and the matching operations moment, as in the live app.

#### Scenario: Advance
- **WHEN** the visitor clicks next
- **THEN** the next recorded step, its customer-facing state and its operations moment are shown

### Requirement: Transaction links
Every on-chain step SHALL link to its transaction on a Sepolia block explorer, and every off-chain step SHALL be labelled as off-chain.

#### Scenario: Keeper step
- **WHEN** the replay reaches the dispatch step
- **THEN** it shows the recorded sender (the keeper) and a working link to that transaction

### Requirement: Batch waits shown truthfully
Demo mode SHALL show the real recorded time between joining and settlement for each batch.

#### Scenario: Waiting step
- **WHEN** the replay reaches a batch wait
- **THEN** it states the recorded wait duration instead of simulating a live countdown

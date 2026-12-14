# Spec Delta

## Purpose
Shows, with recorded on-chain data, the same values as the public sees them and as Norvane sees them.

## ADDED Requirements

### Requirement: Settlement snapshot
When the app records a batch's settlement, it SHALL also record:
- the ERC-4626 vault's total assets, total supply and the shares held by the confidential share wrapper, at the block before and at the block of the settlement transaction;
- every participant of the batch, from `Joined` events.

If a historical read fails, that part SHALL be omitted, never estimated.

#### Scenario: Snapshot recorded
- **WHEN** the keeper's settlement of a joined batch is discovered
- **THEN** the finalize step holds the vault state before and after, and the list of participants with their encrypted amount handles and join transactions

#### Scenario: Old block not readable
- **WHEN** the RPC cannot serve state at the settlement block
- **THEN** the vault snapshot is left out and the rest of the step is recorded

### Requirement: Public vs Norvane view
For the subscribe, settle and deliver scenes, the replay SHALL show a two-column table, "What the public sees" and "What Norvane sees", built only from the run.

#### Scenario: Subscribe
- **WHEN** the subscribe scene is shown
- **THEN** the public column shows Norvane's encrypted entry as a handle and the Norvane column shows the amount

#### Scenario: Settle with several participants
- **WHEN** the settle scene is shown and the run holds participants
- **THEN** each participant is listed by name (or address) with its handle, the batch total is shown as public, and the vault's total assets are shown before and after

### Requirement: Confidential proof of reserves
The replay SHALL include a scene showing Norvane's cShare balance as a handle (public view) and as cleartext (Norvane and anyone it grants access), with the recorded ACL check for Norvane on that handle.

#### Scenario: Reserves scene
- **WHEN** the proof of reserves scene is shown
- **THEN** it shows the handle, the revealed share balance, and the ACL check that Norvane is allowed and the public is not

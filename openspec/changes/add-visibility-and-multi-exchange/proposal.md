# Proposal: add-visibility-and-multi-exchange

## Why

The guided replay says what is private, but it does not *show* it. Two things make Zama's contribution tangible for a partner:

1. **The same values seen two ways**: what anyone reads on-chain (an encrypted handle, or public totals) and what Norvane reads (the cleartext).
2. **Several exchanges in one batch**: each one's amount stays private, and only the sum is public.

## What Changes

- **Recorder snapshots**: when a batch settles, the app records
  - the ERC-4626 vault's public state just before and just after settlement (total assets, total shares, shares held by the confidential share wrapper);
  - every participant of the batch, from the `Joined` events: address, encrypted amount handle and transaction;
  - the cleartext batch total, already decoded.
- **Other exchanges, live**: a "Join as another exchange" panel in Demo settings. With a second MetaMask account, the presenter joins the same open batch as a fictional second exchange (default name "Kestrel Exchange"). The panel shows the open batch id and when it closes, so joins can be timed. Participant names are kept locally and included in the exported run. The customer app only places Norvane orders from Norvane's custody address.
- **Replay "What the public sees / What Norvane sees"**: a two-column table per scene, built from the run:
  - Subscribe: Norvane's entry, shown as a handle vs its amount.
  - Settle: the participants (each a handle), the public batch total, and the vault before → after.
  - Deliver: Norvane's cShare balance, shown as a handle vs its shares.
- **Confidential proof of reserves (scene)**: Norvane's cShare position as the public sees it (handle) and as Norvane or an auditor it grants access to sees it (cleartext). It links to the ACL grant that makes this possible.

Out of scope: redemption (next change), and any value not recorded on-chain.

## Capabilities

### New Capabilities
- `batch-visibility`: recorder snapshots of the vault and the batch participants, and the public-vs-Norvane view in the replay, including the confidential proof of reserves.
- `multi-exchange`: joining the same batch from other accounts as fictional exchanges, with names carried into the run.

### Modified Capabilities
- (none) `demo-replay` and `exchange-earn` live in unarchived changes. Their behaviour is extended, not changed.

## Impact

- `keeper.ts` (snapshots, participants), `run.ts` (optional fields `participants`, `vault`, `labels`; schemaVersion stays 1), `replay.ts`, and new replay components.
- `DemoSettings` gets the other-exchange panel.
- New optional env var `NEXT_PUBLIC_NORVANE_CUSTODY`.
- A new live run with at least two exchanges in one batch is needed to show it with real data.

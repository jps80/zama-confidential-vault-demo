# Design: add-visibility-and-multi-exchange

## Decisions

### D1. Snapshots are taken when settlement is discovered
`discoverBatchSteps` already runs when the batch moves on. For the finalize log, it now reads, at `blockNumber - 1` and at `blockNumber`, the vault's `totalAssets()`, `totalSupply()` and `balanceOf(shareWrapper)`. The KeeperWatcher discovers settlement within seconds while the app is open, so a standard RPC can still serve those recent blocks. If it cannot, the snapshot is omitted.

### D2. Participants come from `Joined` events
These events are public. Each one gives the address and the handle of its encrypted amount. Names come from a local `address → name` map that the other-exchange panel fills in. Unknown addresses are shown as "Other participant 0x…".

### D3. One app, roles by connected account
`NORVANE_CUSTODY` decides the role. Norvane's account drives the customer product. Any other account is "another exchange", available only in Demo settings. That keeps the product realistic, and the multi-exchange setup stays a presenter tool.

### D4. Replay reads only the run
The public column shows handles and public numbers from the run. The Norvane column shows cleartext that Norvane revealed during the run, or amounts derived from it (the deposit from balance reveals). Rows without data are hidden.

## Risks / Trade-offs
- [Both joins must land in the same batch] → The panel shows the open batch id and its countdown. After joining, the tracker shows each account's batch id, so a miss is visible right away.
- [The vault snapshot needs recent state] → Keep the app open in Norvane's account until the batch settles.

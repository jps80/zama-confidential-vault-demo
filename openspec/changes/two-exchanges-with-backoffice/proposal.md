# Proposal: two-exchanges-with-backoffice

## Why

Review feedback: the app was hard to follow, unrealistic, and its value sat in a replay instead of the live demo. A Zama presales demo should show a believable partner product working live. It should also show where an exchange actually sees the value: its back-office.

Two exchanges on the same vault prove live that each one sees only its own positions.

## What Changes

- **Two exchange frontends with distinct brands**:
  - Norvane: dark theme.
  - Kestrel: light theme.
  
  Each has a customer app (Earn, Assets, subscribe, cancel, redeem) with no technical wording. Both brands are fictional and do not imitate any real exchange.
- **A back-office per exchange** (`/<exchange>/admin`), for the exchange's staff only. It shows:
  - the custody signer and the treasury (prefund, decrypt the omnibus balances);
  - the vault's live public state;
  - the batches the exchange joined, with every participant: its own amounts decrypted, the other exchange's amounts encrypted, and an on-chain ACL check that proves the exchange has no access to them;
  - the customer positions and the reconciliation against the decrypted on-chain shares;
  - the activity, with who signed each step.
- **Redemption**:
  - Cancel a subscription whose batch is still open (`quit`).
  - Redeem an active position: the exchange joins the vault's **redeem batch** with its encrypted shares, the keeper settles, and cUSDC comes back. The customer's balance is credited.
- **Demo hub at `/`**: chooses the exchange, the back-office or the guided replay. The guided replay `/demo` stays as the wallet-free demo mode the brief requires.

Out of scope: unshielding cUSDC back to public USDC, and real yield.

## Capabilities

### New Capabilities
- `exchange-frontends`: two branded customer apps on the same engine.
- `exchange-backoffice`: the per-exchange admin console with isolation proven on-chain.
- `redemption`: cancel before dispatch, and redeem through the redeem batch.

### Modified Capabilities
- (none) The single-exchange UI of `reframe-as-exchange-earn` is superseded by `exchange-frontends`. That change is closed as superseded, not archived into specs.

## Impact

- New routes `/`, `/[exchange]`, `/[exchange]/admin`.
- Ledger keyed per exchange. Custody address per exchange: from env, or set in the back-office.
- The backup of the previous version is the branch `backup/v1-norvane-replay`.

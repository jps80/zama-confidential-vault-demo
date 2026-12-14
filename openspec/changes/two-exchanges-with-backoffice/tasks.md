# Tasks

- [x] 1.1 Exchanges config (brands, customers, custody), ledger per exchange with cancel/redeem states, routes and hub. Verify: build; `/norvane` and `/kestrel` look different.
- [x] 1.2 Customer app parameterised by exchange (Earn, Assets, subscribe, cancel, redeem). Verify: build, screenshots of both brands.
- [x] 2.1 Back-office: custody, treasury (decrypt, prefund), vault live state, batches with participants and the isolation ACL check, customer positions and reconciliation, activity. Verify: build, screenshots.
- [x] 3.1 Redeem flow wired into the position (useRedeem, tracking the redeem batch, crediting USDC). Verify: typecheck; live test by the user.
- [x] 4.1 **[user]** Live run: Norvane and Kestrel in one batch; isolation visible in both back-offices; one cancel or redeem. Merge to main.

## Verification log

- Live run on 14 Dec 2026 (user): Norvane and Kestrel joined deposit batch #722. Kestrel joined with 33; the public batch total was 55. The vault went from 497,687.83 to 497,742.83 USDC (+55), and the confidential wrapper's shares from 299 to 354.
- Kestrel's run is recorded in `data/run-2026-12-14-kestrel.json`. The participant list was not captured, because the log range was too large for the public RPC; the range is now bounded to 2,000 blocks. The replay rebuilds participants from the joins recorded in each run.

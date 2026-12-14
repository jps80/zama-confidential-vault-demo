# Tasks

- [x] 1.1 Exchanges config (brands, customers, custody), ledger per exchange with cancel/redeem states, routes and hub. Verify: build; `/norvane` and `/kestrel` look different.
- [x] 1.2 Customer app parameterised by exchange (Earn, Assets, subscribe, cancel, redeem). Verify: build, screenshots of both brands.
- [x] 2.1 Back-office: custody, treasury (decrypt, prefund), vault live state, batches with participants and the isolation ACL check, customer positions and reconciliation, activity. Verify: build, screenshots.
- [x] 3.1 Redeem flow wired into the position (useRedeem, tracking the redeem batch, crediting USDC). Verify: typecheck; live test by the user.
- [ ] 4.1 **[user]** Live run: Norvane and Kestrel in one batch; isolation visible in both back-offices; one cancel or redeem. Merge to main.

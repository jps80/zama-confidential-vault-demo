# Design: add-demo-replay

## Decisions

### D1. A separate `/demo` route, rendered on the client only
It reuses the global styles and the Norvane header. It needs no wallet and makes no chain reads: everything comes from the run file. Keyboard arrows step through the scenes, which makes recording the video easier.

### D2. Scenes built from the run, not hand-written values
`buildScenes(run)` maps recorded steps to scenes: shield → prefund, deposit → subscribe, dispatch, finalize, keeper claim, and reveal-share → reconcile. The deposit amount is the difference between the last revealed cUSDC balance before the join and the first one after it. The shares are the revealed share balance. Wait times come from the step timestamps. If a value is missing from the run, the scene says so; it never fills it in.

### D3. Customer screen as a lightweight mock of the live components
The scenes render static versions of the Earn product card and the position row and detail, with the same CSS as the live app. The live components read the ledger and the chain, which the replay must not do.

### D4. Texts written for the session's audience
For each scene: one plain line, then "Who signed / Who can see / What Zama did". The ACL table is collapsed by default. Labels from the recorded run are rewritten from the exchange's side ("Your …" → "Omnibus …").

## Risks / Trade-offs

- [The 13 Dec run was recorded with the earlier wallet UI] → The data is the same: the account is presented as Norvane's omnibus custody. The run is replaced by the new live run when available.
- [The batch total is missing from the 13 Dec run (Multicall3 decoding was fixed after it)] → The settlement scene says the total is visible in the settlement transaction and links it.

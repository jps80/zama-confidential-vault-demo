# Tasks

- [x] 1.1 Run schema: optional `participants`, `vault`, `labels`; label store; export includes labels. Verify: typecheck, and an exported run holds `labels`.
- [x] 1.2 Settlement snapshot in `discoverBatchSteps` (vault before/after at block-1/block, participants from `Joined`), with omission on read failure. Verify: unit test of the participant/label mapping on synthetic logs.
- [x] 2.1 `NEXT_PUBLIC_NORVANE_CUSTODY` role; customer subscribe gated on it; "Join as another exchange" panel (name, prefund, join, open batch id + time). Verify: build, and the panel shows only for non-Norvane accounts.
- [x] 3.1 Replay: "What the public sees / What Norvane sees" table for subscribe, settle and deliver; participants and vault rows when present. Verify: screenshots with a synthetic run that has two participants and a vault snapshot.
- [x] 3.2 Replay: confidential proof of reserves scene. Verify: screenshot.
- [ ] 4.1 **[needs user, waits for batch]** Live run with Norvane and a second exchange in the same batch; commit the exported run and point the replay to it. Verify: the settle scene lists both participants with handles and the real total.

# Tasks

- [x] 1.1 `src/lib/replay.ts`: scene builder from a run file, with derived amounts and waits, and scene texts. Verify: on `data/run-2026-12-13.json` it yields 9 scenes, the deposit is 10 and the dispatch wait is 10 minutes.
- [x] 1.2 `/demo` page: header, progress, prev/next and arrow keys, customer screen mock and under-the-hood card with the ACL table. Verify: screenshots of every scene with no page errors.
- [x] 1.3 Footer link from the app to `/demo`, and the omitted-steps footnote. Verify: the link works and the footnote lists the redundant claim tx.
- [ ] 1.4 **[needs user]** Deploy to Vercel and put the URL at the top of the README. Verify: `/demo` loads on the hosted URL without a wallet.

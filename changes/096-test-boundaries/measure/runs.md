# The two audited runs (project `a`, 2026-12-16)

Source: each run's `ledger.jsonl`, `evidence/final.md` and `evidence/proof-batches.jsonl` in the Vault, and the two sessions' transcripts (main thread and subagents), listed by a throwaway script that printed every shell call matching jest, tsc, eslint, the e2e runner or `verify.mjs`. Minutes are between ledger lines (wall clock), so a phase includes the model's own time.

## bug-resolution-20261216-cc51 (77 min; estimate 90)

| Phase | Minutes | What ran |
|---|---|---|
| Start, trees, pre-flight | 4 | |
| Reproduction and fidelity judge (2 rounds, one more property) | 28 | the spec at 9 of 9, three times (3.2, 2.9, 5.3 min calls) |
| Diagnosis (beside the last reproduction call) | 7 | 3 unit probes at the base, under 0.5 min each |
| Fix | 7.5 | regression unit test red 4/4 at the base, green; related tests; `tsc` at base and HEAD |
| Review | 2 | Lows sent to Not done |
| Final verification | 8 | a dev server (one died at start on a watch variable), final batch 1 lost to a wrong `--e2e` value, batch 2: kit e2e 9 of 9 |
| Full suite | 22 | one jest run per project of the monorepo: pass, no new failure |
| Ship | 2 | |

## bug-resolution-20261216-272d (107 min; estimate 105)

| Phase | Minutes | What ran |
|---|---|---|
| Start, intake, pre-flight | 7 | |
| Reproduction | 19 | `checks.mjs brief` refused the template twice; a rate-limit restart; 4 spec calls of 2.2 to 3.4 min; 8 of 18 runs ended on the kit's property switch |
| Fidelity judge (3 rounds, one more property) | 17 | |
| Diagnosis | 8 | |
| Fix | 5 | regression unit test file (mapper, 5 cases): red at the base (2 cases failing, 1 of 1 runs), all 5 green at HEAD; related tests: 1 file |
| Review, a Low fixed, review again | 5 | |
| Stack for the final e2e | 4 | `node_modules` junction moved to another major version of the UI library; type baseline measured again (180 errors at the base) |
| Final verification | 23 | kit spec, 7 tests × 5 repeats (45 runs, 3 property-switch flakes), then the spec synced and 7 × 5 again |
| Full suite | 15 | stopped by the owner, no result |
| Ship | 1 | |

## Test calls counted in the transcripts

| Run | jest | tsc | e2e runner | `verify.mjs checks` and `--final` | suite |
|---|---|---|---|---|---|
| cc51 | 6 | 12 | 4 | 8 | 1 |
| 272d | 3 | 12 | 14 | 4 | 1 |

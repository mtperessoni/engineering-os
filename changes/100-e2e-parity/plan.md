# Plan 100: e2e inside a playbook at the cost of the plain model, measured

Status: S1 to S3 built (2026-12-17); the S3 run and S4 wait for the owner's yes to the trial budget. Owner's "siga em frente e implemente em paralelo", then "finalize". Size L. Base `7b8302ae` (the history rewrite of 2026-12-17 renamed `9477232d`); lands on main after plan 099 (`14b110ff`), which touches none of its files. Built in the detached worktree `C:/Projects/eos-wt-100`, coordinated with the session that built plan 099.

## Request

The owner, 2026-12-17: running e2e with the playbooks costs far more than without them. Keep only the limits of what must not be done while tests run, and leave e2e for validating and for diagnosing free to the model. "We need the same performance we have without the skill." Then: revise the plan by our practices, coordinate it with the other session's corrections, have an Opus 5.5 high review check that the gain is real, and implement in parallel.

## Split with plan 099

Plan 099 (item 6, "E2e without method") removes the e2e method text, the mandatory browser exploration, the mid-run kit ceremony, the per-attempt records and the tool gates. An Opus 5.5 high review of its worktree (2026-12-17, read-only) confirmed this and sent seven findings to 099: the late e2e in feature-development, two lost or weakened limits (no file in the client's main checkout; a cap on attempts that differ), the stack-and-login hand-on of T-B7, stale text, a method test, and the proof risk. Those belong to 099.

This plan keeps what 099 does not do. The review's verdict: 099 removes most method but shows no parity, since its evidence is 3 runs against 1 run without a playbook and its Done when has no timing item (EFF-29).

## 1. Goal

A playbook's e2e work costs no more wall time and calls than the plain model doing the same work, with the outcome still met. Measured, not claimed.

## 2. Slices

- **S1. Baseline.** Read-only. The e2e windows of playbook runs since 2026-12-12, and sessions with no playbook that ran e2e in the last 30 days, give turns, minutes, cost and calls by class. Plan 088's scripts are reused. Output: `measure/baseline.md`, aggregates only.
- **S2. `collect.mjs` after `verify.mjs`.** Plan 099 deletes `verify.mjs`, and the collector's batch, suite, runner-start, established-rerun and same-proof signals key on its commands. Each signal also recognizes the direct runner command, so field signals stay comparable before and after 099. A signal that only verify's records gave says so in its note.
- **S3. The parity A/B.** `evals/e2e-parity/`: the same planted shelf-app bug (B1) and the same outcome grader, in two cases. `playbook-bug` runs /bug-resolution; `plain-bug` gives the model the same report and the same requested result with no playbook. The two prompts differ only by the `/bug-resolution` prefix and the Skill tool. Both arms load the arm's rules as `CLAUDE.md` (runner), so `plain-bug` is "rules, no playbook", not a bare model. The grader is code and blocks (`grade.mjs`): a fix branch with test files only beside `public/app.js`, a new e2e spec red on an assertion with the original code and green at the fix, `npm test` and the whole `playwright test` green, a hidden oracle spec of B1's expected result green, nothing pushed. It was checked on a prepared copy: an unfixed copy fails, a correct fix passes every check, and a weak spec that passes on the unfixed code fails `red`. `compare.mjs` reads the runner's `results.jsonl` and passes when:
  - the playbook case passes every trial on the new arm;
  - its median wall time and tool calls are within 15 % of the plain case;
  - its median wall time is at least 25 % under the playbook case on the base arm;
  - medians read only valid trials (passed, timed, neither capped nor errored), and a reference cell with fewer than 2 of them is inconclusive.
- **S4. Executor ceiling during e2e.** `agents/eos-executor.md` stops at 50 to 60 calls, while an e2e window takes a median of 165 turns (plan 088), so delegated e2e breaks into hand-overs. Decided by the S3 numbers.

## 3. Run of S3

```
node tools/eval/runner.mjs run --cases evals/e2e-parity/playbook-bug --arms base=7b8302ae,new=<main sha with 099 and 100> --trials 3 --out <dir>
node tools/eval/runner.mjs run --cases evals/e2e-parity/plain-bug --arms new=<main sha with 099 and 100> --trials 3 --out <dir>
node evals/e2e-parity/compare.mjs <dir>/results.jsonl
```

That is 9 playbook-sized trials, each at most 90 minutes. The runner needs the owner's auth recipe and a token budget (formats-and-runner, Isolation), so it starts only on the owner's yes to that budget.

## 4. Out of scope

Everything plan 099 owns: the playbook text, the limits, the gates, `agents/`, `evals/bug-resolution/`.

## 5. Estimate

S1 45 min, S2 60, S3 45 to build plus the trials' run time, S4 30: about 3 hours of work.

## 6. Done when

1. `measure/baseline.md` gives the with-playbook and no-playbook numbers by class, or the reason one is missing.
2. `collect.mjs` classifies direct runner commands like the `verify.mjs` ones, tested (`node --test tools/eval/`).
3. `evals/e2e-parity/` dry-runs (both cases read; §3 runs 9 trials, the plain case on the new arm only), `compare.mjs` and `grade.mjs` are tested (6 of 6, 2 of 2), and `grade.mjs` was checked on a prepared copy in three states.
4. After 099 merges: the A/B ran, and `compare.mjs` reported `met` or what is not met. S4 is decided from it.
5. An independent review of this plan's diff leaves no Critical or High open.

## Log

- 2026-12-17: coordination with the plan 099 session. Opus review sent there. S1 and S2 dispatched to two executors in this worktree. S3 cases, graders and `compare.mjs` built (4 of 4 tests, dry-run of 12 trials).
- 2026-12-17, S1 done (`measure/baseline.md`). Median per e2e window, with a playbook (n=9) against without (n=22):
  - active minutes: 56.2 against 30.3;
  - wall minutes: 138 against 46.1;
  - turns: 135 against 81.5;
  - estimated cost: 6.6 against 5.3 USD;
  - spec runs: 10 against 6.5, red 62 % against 41 %;
  - run records: 21 % of calls with a playbook, 6 % without.

  These are confirmed as measurements. That the playbook causes the gap is probable: no difference reaches p < 0.05, and the groups are not matched (a whole ticket against arbitrary sessions). The A/B of S3 is the matched test. After-measure: `node measure/measure.mjs 2026-12-12 <to> 30 "<label>"`.
- 2026-12-17, S2 done. `collect.mjs` and `tools/run-log/signals.mjs` recognise direct e2e runner, suite and kit commands beside `verify.mjs`. Signals that only verify records gave carry a note that they are not available after 099. Tests: 188 of 188 in `tools/eval`, 182 of 182 in `tools/run-log`; new cases written failing first.
- 2026-12-17, review round 1 (`eos-reviewer`, independent): 1 High, 4 Medium, 4 Low. All fixed:
  - **High:** the LLM graders were advisory, so `pass` stayed null and the verdict could never be `met`. They were replaced by the code grader `grade.mjs`.
  - **Medium:** `compare.mjs` let failed or errored reference trials move a median; it now reads valid trials only, and a thin reference is inconclusive. The judge could not run the checks; the code grader runs them. `isCheck`/`isSuite` changed historical counts; they are back to base, pinned by a test against base values. `E2E_RUN` had false positives (file commands, `--check`, a generic `scripts/run.sh`, a quoted mention) and missed backslash paths; tightened and tested, and `signals.mjs` `FILE_CMD` covers `rm`, `del` and `Remove-Item`.
  - **Low:** the prompts were asymmetric, the trial count did not add up, `measure.mjs` wrote `tables.md` after a failed step, and the scripts wrote raw output relative to the shell's folder. All fixed: each script now pins itself to its folder (checked from `C:/`), and `tables.md` reproduces byte for byte. `patch1.mjs` and `patch2.mjs` were removed.

  The review-fix tests were written after their fixes; each was run against the fix. Tests: `tools/eval` 188 of 188, `tools/run-log` 182 of 182, `evals/e2e-parity` 8 of 8.

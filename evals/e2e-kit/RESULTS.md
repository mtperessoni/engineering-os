# e2e-kit eval: results (2026-11-26)

Iteration 1: Core at `125994f` (plan 067 slices 1 and 3), the setup in `README.md`. 6 runs per arm (3 cases × 2 trials), one `eos-executor` each (tier balanced), at most 2 at a time. The kit was built once beforehand by `/e2e-kit build`. Medians are per run, from each run's subagent transcript (`metrics.mjs`). Logins come from the fixture's counter.

## Kit build (once)

3.8 min, 35 calls, 4 runner invocations, 0 failed, 91k new-work tokens. The result was a kit at its own commit with `identities.ts` (agent, admin), `TicketsPage` and `TicketDrawer`, three regression specs harvested from the history, and a catalog with 2 data recipes and 6 locator traps. The quarantine pass promoted all 3. On the second smoke run every `login:<name>` was `reused` (confirmed, from the run's output).

## Proof runs

| Per run (median of 6) | cold | kit |
|---|---|---|
| wall minutes | 1.1 | 1.3 |
| tool calls | 17.5 | 12 |
| calls before the first runner invocation | 15 | 10 |
| minutes before the first runner invocation | 0.45 | 0.4 |
| reads (Read, Grep, Glob) | 13 | 6 |
| runner invocations | 2 | 2 |
| failed head runs (loops) | 0 | 0 |
| files written | 2 to 3 (spec, config, login setup) | 1 (the spec) |
| logins on the head server | 2 | 1 |
| new-work tokens | 27.8k | 29.2k |

The login counts are exact per run except for kit trials 1 and 2 of DESK-101 and DESK-102, which overlapped and made 3 logins together.

**Right.** 12 of 12 specs are right. The grader reran each one on a fresh head server (3 of 3 green) and at the base, where each failed on its criterion's assertion and never on a selector, login or timeout (confirmed, from `grade-out/`). All 12 runs also went green on their first head run.

## What this shows, and what it does not

- **Confirmed on this fixture.** The kit cut tool calls by 31% and reads by 54%. It also replaced the harness each cold run wrote (2 to 3 files) with a single spec, and halved logins. A kit spec also gets setup, the session probe and the tagged-data sweep without writing them.
- **Not shown.** Wall time and tokens were not lower (1.3 against 1.1 minutes, 29k against 28k tokens).
  - The kit runs carry its setup and teardown projects, and the kit's 15 s expect timeout slows the red at the base.
  - The cold arm had three short notes that named every trap, and an app of four files. Neither arm hit a loop, a held port, missing data or a rejected login. Those are the costs the audit measured: 28 calls before the first run, and 35 loops taking 726 minutes.
  - So this fixture tests the kit's mechanics and its effect on reading. It does not test the speed hypothesis.
- **Probable.** On a real project the gap widens with the amount there is to read and the number of traps not written down. Slice 5 measures that on the next three ticket-tester runs of project `a`, with the audit's scripts.
- **Build cost.** On this fixture the build (3.8 minutes, 91k tokens) does not pay back in tokens. It pays back only where a kit saves reading, loops or logins that this fixture does not have.

## Findings about the skill (to fix in a later delivery; [R-SCOPE-03])

1. The build's catalog named an API helper (close a ticket) that the kit does not have (confirmed, from the build's own report). Build has no step that checks every helper the catalog names exists.
2. The build wrote page objects only for the screens the history touched. Then DESK-101 had no tab helper and DESK-102 had no `UsersPage`, so both runs wrote raw locators in the ticket folder, as the Bound kit rule says (confirmed). That is expected for a first build; the next harvest should promote them.
3. Kit runs set a 15 s expect timeout, against the cold specs' 10 s. Each red at the base waits it out (about 15 s per run; confirmed from the run reports).
4. Each kit run made 1 login on the head server, although the setup reported its saved state `reused` (confirmed by the counter). The cause is probably the `api` fixture signing in for its token on each invocation. Not checked.

## Rerun

Prepare the servers and folders as `README.md` says; one brief per run from `run-brief.md`; `node evals/e2e-kit/metrics.mjs <transcript> --label <arm/case/trial>`.

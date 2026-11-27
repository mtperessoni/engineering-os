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

# Iteration 2 (2026-11-27)

**Setup.** Core is at `e83ac7f` (plan 068 slice 1: capabilities, the adapter, one doc per capability). Iteration 1 found the fixture too easy, so iteration 2 made it harder:
- the fixture gained two sites (a tenant) with an `X-Desk-Site` header, the chosen site kept in sessionStorage, a Mine tab, an admin's reassignment through a people picker rendered in a portal, and "Closed by" in the drawer;
- three cases were added: DESK-104 (a site switch with a Billing ticket of its own), DESK-105 (a closed ticket found by its state) and DESK-106 (two identities: the admin reassigns, the agent sees it);
- the grader's 6 reference specs are green 3 of 3 at head (18 runs) and each red at the base on an assertion (confirmed, [results/iteration-2/reference.txt](results/iteration-2/reference.txt), rerun after the review's two fixture fixes).

**Arms.** One trial per case and arm, an `eos-executor` each (tier balanced), at most 2 at a time.
- `cold`: no kit.
- `kit v1`: iteration 1's kit, unchanged, built before the sites existed.
- `kit v2`: a fresh `/e2e-kit build` at `e83ac7f`, from the same history and today's app docs.

Each arm targets its own head server, so the fixture's counter gives the logins. Before the runs, each kit's logins were warmed by one smoke, which is not counted.

## Kit v2 build (once)

7.9 min, 49 calls, 4 runner invocations (1 failed), 174k characters of context ([context.tsv](results/iteration-2/context.tsv)), and 3 logins in all. All confirmed:
- `npm run check`: `adapted sign-in, tenant, navigate, records, lookup, api; not adapted none`, and every name the catalog gives exists;
- 5 areas, 5 regression specs (11 tests) green on `local` with `--repeat-each 5`, nothing quarantined;
- the 7 capability docs and 5 guides;
- a catalog with 9 Locator traps, all specific to desk, each with its locator. The generic traps stayed in the capability docs.

Its warm-up smoke made 2 logins (agent, admin), against 3 for kit v1. That is iteration 1's finding 4 fixed.

## Proof runs

All 18 run specs are right (confirmed, [results/iteration-2/grade.txt](results/iteration-2/grade.txt)). The grader reran each one on a fresh head server, green 3 of 3, and once at the base. There each failed on its criterion's assertion (an expect that timed out on the missing behaviour), never on a selector, a login or the test's own timeout.

The specs were graded before the review's two fixture fixes: an assignee must have the ticket's site, and signing out drops the kept site. Neither is on any case's path (probable). The metrics per run are in [metrics.jsonl](results/iteration-2/metrics.jsonl), the login counters in [logins.tsv](results/iteration-2/logins.tsv), and the context read and app-source reads in [context.tsv](results/iteration-2/context.tsv) (measured after the review, by `metrics.mjs` over the same transcripts). Kit v2's DESK-101 to 103 runs shared one counter that was not read after them, so their logins are not counted.

| Per run (median of 6) | cold | kit v1 | kit v2 |
|---|---|---|---|
| wall minutes | 1.1 | 1.35 | 1.35 |
| tool calls | 15.5 | 18.5 | 13.5 |
| calls before the first runner invocation | 12.5 | 16.5 | 11 |
| failed head runs (loops), total over 6 | 2 | 0 | 0 |
| logins on the head server | 3.5 | 1 | 0 (DESK-104 to 106 only; 101 to 103 not counted) |
| files written | 2 to 4 (spec, config, login setup, a run script) | 1 | 1 |
| runs that read the app's source | 6 of 6 | 6 of 6 | 3 of 6 |
| context read (tool-result characters) | 24k | 50k | 63k |
| new-work tokens | 31k | 47k | 52k |
| raw locators in the spec (DESK-101, 104, 105) | n/a | 2 to 4 | 0 |

Kit v2's specs called the capabilities in all 6 runs: `user.records.create` and `read`, `user.tenant.choose` and `current`, `user.lookup.find`, `user.nav.to`, and `asIdentity` for a second identity.

Two kit v2 runs lost 2 to 3 minutes each to a shell command waiting on stdin, while they wrote a PowerShell wrapper through a bash heredoc (DESK-102 and DESK-106; confirmed from their reports). Without those two, kit v2's median wall time is 1.3 minutes.

**Against iteration 1, on DESK-101 to 103.** The medians are from 1 run per case here and 2 there, so they are probable only.

| Per run | iteration 1 cold | iteration 1 kit | iteration 2 cold | kit v1 | kit v2 |
|---|---|---|---|---|---|
| tool calls | 17.5 | 12 | 15 | 18 | 12 |
| new-work tokens | 27.8k | 29.2k | 30k | 45k | 51k |
| logins | 2 | 1 | 3 | 1 | not counted |

The same kit v1 now takes 18 calls and 45k tokens, against 12 and 29k in iteration 1. Probably two causes:
- every kit run now starts by listing the whole kit (13k to 17k characters);
- the app's source grew, and runs still read it.

## What this shows, and what it does not

- **Confirmed: the kit removes the harness work.** It cuts loops from 2 to 0, logins from 3.5 to 1 (v1) and to 0 (v2, in the 3 runs whose counter was read), and files written from 2 to 4 down to 1. A kit spec gets its setup, session reuse and tagged cleanup without writing them. These are the costs plan 067's audit measured on real projects: 35 loops taking 726 minutes, and about 14 runs losing time to the login.
- **Confirmed: kit v2 writes specs through the capabilities.** It uses no raw locators, works with tenants and a second identity, and found and made records with no harness code.
- **Confirmed: a kit costs more context than it saves on this fixture.** Kit v2 reads 2.6 times the characters a cold run reads, and uses 1.7 times the tokens. A run lists the whole kit (17k), reads whole files with `cat` (the catalog, guides, page objects and a regression spec; 15k to 20k), and half the runs still read the app's source. Progressive disclosure holds in the files, but runs do not follow it: nothing tells them what is enough.
- **Confirmed: no gain in wall time.** 1.1 minutes for cold against 1.35 for both kits. A kit run carries its setup and teardown projects, and its red at the base waits out the expect timeout: 10 s in v2, 15 s in v1.
- **Probable: a stale kit costs more calls and context than no kit.** Kit v1, built before the sites, took more calls than cold (18.5 against 15.5, one trial per case), wrote site support inline in the spec, and still read the app. It still removed the loops and most logins (above).
- **Confound.** Kit v2 was built after the sites, the Mine tab and the reassignment existed. Its catalog maps them, which helps DESK-104 to 106. That is what a kit kept current does, but those cases measure a current kit against a stale one, not the capabilities alone.
- **Probable.** On a real project, where a login takes seconds, loops cost minutes and the app's source is large, the removed loops and logins outweigh the extra reading. On this fixture they do not, because cold runs have three short notes that name every trap.

## Skill checklist (kit v2)

| Item | Met | Evidence |
|---|---|---|
| Adapter filled, or each unfilled section named with its reason | yes | `npm run check`: all 6 adapted |
| One doc per capability, reached through the index | yes | the kit's capability docs folder: README and 6 docs |
| `npm run check` passes | yes | exit 0, catalog names only what exists |
| Catalog traps specific to the project only | yes | 9 traps, each a desk locator or timing; the generic ones are in the capability docs |
| Smoke green twice, second run `reused` | yes | the build's report; the warm-up made 2 logins, then 0 over 6 runs |
| Iteration 1 finding 1 (catalog names a missing helper) | fixed | `check-kit` catalog check |
| Iteration 1 finding 2 (page objects only for screens the history touched) | fixed | 5 areas from the history and the app docs; v2 specs have no raw locator |
| Iteration 1 finding 3 (15 s expect timeout) | reduced | v2's base reds wait 10 s instead of 15; the wait itself remains (improvement 9) |
| Iteration 1 finding 4 (one login per invocation) | fixed | 0 logins over the 3 kit v2 runs whose counter was read (DESK-104 to 106), and 1 per identity in the 2026-11-27 template upgrade's two full suites (kit v3, plan 068 log) |
| A run uses `user.*`, never re-implements it | yes | 6 of 6 specs |
| A run names the gaps it met | yes | e.g. DESK-105: `lookup.find` returns the raw row, whose `name` is undefined |

## What to improve, by expected gain

| # | Finding (evidence) | Change | Slice of plan 068 |
|---|---|---|---|
| 1 | Kit runs read 2.6 times a cold run's context: a listing of the whole kit (17k) and whole files (15k to 20k) | A kit brief: one command, `npm run brief -- <area>`, printing the area's catalog rows, the `user.*` calls, the page-object method signatures, the area's traps and data recipes, in about 3k characters. The Bound kit rule reads the brief first, and never lists the kit. Target: kit context at or under cold's | new, before 4 (with D3 screens) |
| 2 | Half the v2 runs and all v1 runs still read the app's source to learn the screen | Screen context as data (D3) and a seed per area (D4), read through the brief | 4 |
| 3 | Every run fought PowerShell's `NO_COLOR` noise; two lost 2 to 3 minutes writing a wrapper script; runs wrote 2 to 4 commands per proof | The `proof` command (D6): head ×N and base in one call, the env set, output to a file, a summary line | 2 |
| 4 | `NO_COLOR` and `FORCE_COLOR` both set make every worker print a warning that PowerShell reports as an error | The template's config drops the conflict for its workers | 2 |
| 5 | The template lacks `.gitignore` and `harvest-log.md`; `VirtualList.scrollTo` counts rows before the redraw; `check-kit` takes `GET /api/users` in a cell for a path | Fix in the template, with a test each | 2 |
| 6 | `lookup.find` returns the raw row; `records.create` returns `name` | One record shape for both, with the doc | 2 |
| 7 | The build: the sheet in a non-interactive run, direct promotion against quarantine, and a map that is already complete are not covered | SKILL build steps | 6 |
| 8 | A stale kit costs more than none (v1) | `doctor` names the areas whose screens changed since the build | 4 |
| 9 | Each kit red at the base waits out the expect timeout | The `proof` summary reads the red as soon as the assertion fails (D6) | 2 |

## Rerun

Prepare the servers and folders as `README.md` says. Write one brief per run from `run-brief.md`. Then run `node evals/e2e-kit/metrics.mjs <subagent transcript> --label <arm/case/trial>`. A subagent's transcript is `<session>/subagents/agent-<id>.jsonl`, not the task's output file.

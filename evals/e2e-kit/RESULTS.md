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

# Iteration 3 (2026-11-27): does the Kit retro make later runs better?

Plan 068 D13 ends every run that proves through the kit with a Kit retro (`playbooks/e2e-kit/references/retro.md`). This iteration asks whether a kit that learns from its runs serves later runs better than the same kit kept as built.

**Setup.**
- **Arms.** Both start from kit v3, the kit at Core `8655722`, commit `2945f6b`.
  - `static`: every run gets a fresh clone of kit v3.
  - `retro`: the learning runs DESK-104, 105 and 106 each end with a Kit retro. The retro is run in the same agent, continued by its ID, and it commits to the arm's kit. Each later run clones the evolved kit.
- **Order.** Both arms prove the new cases DESK-107 (two identities' Mine tabs after a reassignment) and DESK-108 (Closed by names the closer) twice each.
- **Servers.** Each arm has its own head server (4411 and 4412). Each case has its own base, red only on its own change (`--base <key>`).
- **Grading.** 14 runs, all graded by `grade.mjs` per criterion. Each spec is rerun 3 of 3 at a fresh head (4401) and once at its base, from the run's folder.
- **Evidence.** `results/iteration-3/`:
  - `grade.jsonl`
  - `metrics.jsonl`, with each retro measured on its own through `--since`
  - `retro.tsv`
  - `logins.tsv`
  - `locators.tsv`
  - `runs.tsv`, with the agents and times
  - `reds.tsv`, each run's head reds as its report states them, against `metrics.mjs`
  - `kit-evolved.txt`, the evolved kit's check, full suite, commits and line counts

## Results

**Right.** 14 of 14 (confirmed, `grade.jsonl`). Every spec asserts every criterion by its id, is green 3 of 3 at head, and is red at its base on a criterion's assertion. AC-2 is the red in 106, 107 and 108; there the toast of AC-1 shows at the base too.

**What the retros did** (confirmed, `retro.tsv` and the evolved kit):

| Retro | Result | Cost |
|---|---|---|
| 104 | Nothing to add: the run used only capabilities, with no red | 0.6 min, 6 calls, 16k tokens |
| 105 | Promoted the run's spec to `ticket-drawer`; added `TicketDrawer.closedBy()` and 3 catalog rows | 1.9 min, 12 calls, 24k tokens |
| 106 | Promoted the run's spec to `reassign` (the Mine tab after a reassignment); added a two-identity trap | 1.4 min, 13 calls, 19k tokens |

- **Total cost:** 3.9 minutes and 59k new tokens, about 1.3 minutes and 20k per retro. The minutes are the active span, from the first to the last transcript line after the retro message. They leave out the wait before the agent resumes, so `runs.tsv`'s start-to-end bounds give more: 2.7 minutes for retro 106.
- **The evolved kit is clean** (`kit-evolved.txt`). It is 2 commits, 50 lines added and 3 catalog rows extended, with no line that worked before changed. `npm run check` passes. The full suite is 17 of 17 on the arm's head: kit v3's 15 plus the 2 promoted specs. `harvest-log.md` has the 2 retro lines. Each retro cloned, gated, fast-forwarded and unlinked its `node_modules` junction before removing the clone.

**The later runs, DESK-107 and 108**, two trials each, are medians per arm over 4 runs (`metrics.jsonl`). Reds are the runs' own reports (`reds.tsv`). `metrics.mjs` `runner_failed_head` matches them in 13 of 14 runs; it misses retro 108 t2's red, which passed the tool timeout and finished in the background.

| | static | retro |
|---|---|---|
| Right | 4 of 4 | 4 of 4 |
| Runs with a red before the first green | 2 of 4 | 3 of 4 |
| Wall minutes | 2.25 | 2.8 |
| Tool calls | 15.5 | 16.5 |
| Context read (characters) | 47.5k | 47.2k |
| New tokens | 45k | 46k |
| Raw locators in the spec | 1 | 1 |
| Logins | 0 | 0 |

Every red before a green was the spec's own mistake, on a trap the kit did not record. None was the assertion.
- **The drawer's `Assignee:` shows the username, while `Closed by:` shows the display name.** This hit both arms, in 3 of the 4 DESK-108 runs.
- **The admin's reassign save lands after the drawer closes.** The second identity read its Mine tab before the toast (retro 107 t2).
- **The app removes the drawer itself on close, so `drawer.dismiss()` waits forever.** One invocation took 3.3 minutes (retro 108 t2).
- **`Toast.expectShown` takes no message.** Three runs had to assert the toast's locator themselves to carry the AC id.

## What this shows, and what it does not

- **Confirmed: the retro works as designed.** It added only what a run lacked, behind gates, and never broke the kit. It costs about 1.3 minutes and 20k tokens per run. It also said `Nothing to add` when that was true.
- **Confirmed: in this chain, the retro's additions did not make DESK-107 and 108 faster or more right.** Both arms are right 4 of 4. The retro arm is not better on reds, wall time, calls or context. Its higher wall median comes from its two runs with a red, 3.5 and 4.9 minutes, so the two arms are within noise at two trials.
- **Why (probable).** The retros recorded what 104 to 106 met: the Closed-by drawer and the Mine tab after a reassignment. The traps that cost the later runs lie in the same screens but were never met by a learning run: the assignee's username, the save race, the self-removing drawer and the toast without a message. All four show up in the later runs' own trap lines, so a retro after 107 or 108 would have recorded them. That was not measured here.
- **So the evolution pays only when later tickets meet the traps earlier runs met.** Three learning runs with no red gave the retro little to learn: §2's main source, "every red that was not the assertion", was empty in all three. The gain needs either more runs on the same screens, or retros that also record traps a run found without a red. The second is the cheaper path.
- **The baseline was already strong.** Kit v3 runs reach their first runner call at about 0.5 minutes, with 0 logins and about 1 raw locator. That leaves the retro little room on this fixture.

## Findings (for a later delivery; [R-SCOPE-03])

| # | Finding (evidence) | Change |
|---|---|---|
| 1 | All four traps that cost the later runs were in their own reports, yet a retro reads only reds and missing capabilities (§2) | `retro.md` §2: also read the traps the run's hand-back names, each checked against the catalog |
| 2 | `Toast.expectShown` takes no message: 3 runs asserted the toast's locator by hand to carry the AC id | Core template: page-object assertions take an optional message (a Core candidate, never from a project's retro) |
| 3 | `metrics.mjs` took only port 4312 as a base, so every per-ticket base red counted as a head failure. `failures_before_first_green` also counts base reds. An invocation past the tool timeout is not seen | The base port is fixed in this iteration: `--base-port`, with a test. The other two remain: read the runner's exit from its output file, not from the tool result |
| 4 | The grader missed a criterion asserted through a helper whose message is `${id}: …` (retro 107 t2). The independent review found more: a criterion "asserted" by an `expect` with no message, or by a commented-out one; a head check that held for any count of repeats; and a base read from its first failure only | Fixed in this iteration, with a test each. Every run was regraded from its saved reports with the fixed version, and all 14 are still right |
| 5 | Runs wrote their outputs in shared folders (the state folder, the runs' parent) | `run-brief.md`: name an output folder per run |

## Rerun (iteration 3)

1. Start one grading head, one head per arm, and five bases: `node evals/fixtures/desk-app/server.mjs --port <p> [--base DESK-10x]`.
2. Clone kit v3 once per run. In the retro arm, clone from the arm's kit after each retro.
3. Fill `run-brief.md` per run.
4. After the run's report, continue the same agent with the Kit retro task (the kit path, the arm's head, and the record file in place of `report.md`). Record the time you send it.
5. Measure the run with `metrics.mjs --base-port <its base> --until <that time>`, and the retro with `--since` it.
6. Grade each spec with `grade.mjs` on JSON reports of a 3-of-3 head run and a base run.

# Iteration 4 (2026-12-03): plan 071, and helpers against docs alone

Plan 071 has a run explore live through the Playwright MCP, write the spec once from the code it printed, and rerun it, with a kit that fails fast, writes `evidence.json` and hands its saved login to the browser tool (`npm run session`). The owner asked three things:
- does it work and follow the practices researched;
- is a proof faster;
- do the kit's helpers (capabilities, page objects, fixtures, the session) serve the MCP, or would docs split by context, read on demand, do as well.

**Setup.**
- **Kit.** A fresh desk kit built by `/e2e-kit build` at Core `32db320` from the same history, in one headless `eos-executor` session (10 min). It has 6 capabilities adapted, 4 areas, 7 recipes and 21 regression tests, and its smoke passed twice, the second with every login `reused`. The build brief named the recurring flows to give recipes, so the kit covers the cases' flows (`briefs/build-brief.md`).
- **Arms.**
  - `A`: the kit with the template before plan 071 (no bounded timeouts, no evidence reporter, no session), the rules of Core `dc47c63` (a worktree), and no browser tool. That is the state before plan 071.
  - `B`: the kit as built, the current rules, and the agent's own `browser` server.
  - `C`: no helper code. The same knowledge as 16 docs split by context (38.5 KB, against 41 KB of kit docs), written from the kit by an agent (`briefs/docs-brief.md`), with a work folder that has Playwright installed, and the browser server.
- **Rounds.**
  - Main: DESK-106, 107 and 108 × 2 trials × 3 arms = 18 runs.
  - No recipe: the owner asked for it after the main round showed no run needed the browser. The kit and the docs lose everything specific to reassigning, the Mine tab and closing a ticket (recipes, catalog rows and traps, regression specs, page-object methods, API helpers), with `npm run check` green (`briefs/ablate-brief.md`). It runs DESK-107 × 2 and DESK-108 × 1 per arm, 9 runs.
- **Runs.** Each run is one `claude -p --agent <eos-executor | its pre-071 copy>` session on Sonnet 5.5, with `run-brief.md` filled by `scripts/prep.mjs`, at most 2 at a time. Each arm has its own head server and saved-login folder (A and B warmed by one smoke), and each case has its own base.
- **Measures and grading.** `metrics.mjs` measures each transcript; it now counts the kit runner, the browser-tool calls and the red and green durations, with a test. `grade.mjs` regrades each spec 3 of 3 on a fresh head and once at its base. A practices audit (`scripts/metrics-all.mjs`) reads each spec and each browser call.
- **Evidence.** `results/iteration-4/`:
  - `runs.tsv`, `metrics.jsonl`, `grade.jsonl`, `practices.jsonl`, `summary.json`;
  - `reds.tsv`, each run's reds from its own report;
  - `functional.txt`;
  - the briefs and the scripts.

## Functional check (confirmed, `functional.txt`)

On a clone of the built kit:
- `npm run check` passes, with all 6 capabilities adapted.
- `npm run session -- agent` prints the target, the saved login's path, the init script's path and the login code, which names only those paths.
- A spec clicking a button that does not exist fails at the click in 10.2 s, and the whole invocation takes 16 s.
- `evidence.json` holds the row with its AC id, status, duration, first error line and the error-context path.
- No password appears in any of the outputs.

## Results

**Right: 27 of 27** (confirmed, `grade.jsonl`). Every spec asserts each criterion by its id, is green 3 of 3 on a fresh head, and is red at its base on a criterion.

Medians per run (`summary.json`). Reds are from the runs' reports (`reds.tsv`).

| | A main | B main | C main | A no recipe | B no recipe | C no recipe |
|---|---|---|---|---|---|---|
| runs | 6 | 6 | 6 | 3 | 3 | 3 |
| wall minutes | 1.5 | 1.6 | 2.0 | 2.3 | 2.4 | 2.9 |
| tool calls | 18.5 | 19 | 24 | 18 | 29 | 26 |
| minutes before the first runner call | 0.6 | 0.6 | 1.0 | 1.1 | 1.2 | 1.2 |
| runs with a spec red before right | 0 | 0 | 4 (5 reds) | 0 | 0 | 2 |
| logins on the arm's head (total) | 0 | 0 | 3 | 0 | 0 | 2 |
| runs that used the browser tool | 0 | 1 (4 calls) | 0 | 0 | 3 (median 8 calls) | 0 |
| runs that read the app's source | 1 | 1 | 1 | 2 | 2 | 3 |
| context read (k characters) | 51 | 45 | 50 | 75 | 85 | 55 |
| new tokens (k) | 53 | 54 | 64 | 68 | 74 | 70 |
| one runner call, red / green (s) | 23 / 23 | 21 / 21 | 9 / 15 | 16 / 26 | 31 / 24 | 21 / 18 |

Two B main runs (107 t2 and 108 t2) took 12.5 minutes, and both are still right. In each, a shell command waited on stdin: a `python -` heredoc in 107 t2, a heredoc writing the spec in 108 t2. It hit the tool's 120 s limit and was moved to the background, and the non-interactive session then sat idle for about 9 minutes until it ended (confirmed, the transcripts' gaps: 23:26:05 to 23:34:55 and 23:38:33 to 23:47:32). It is the agent's shell trap, not the method. Without these two runs, B main's median is 1.5 minutes instead of 1.6. The second round also started before the first had ended, so B-107-t2 and B-108-t2 each shared arm B's head with two no-recipe runs, for about 3.8 and 3.3 minutes in all; their login counts, and those of the runs they overlapped, are approximate.

**Practices** (confirmed, `practices.jsonl` and the transcripts):

| Practice | All 27 specs and runs |
|---|---|
| Headless; no headed flag, `--ui` or `--debug` | 0 headed |
| Fixed sleeps, network idle, element refs in specs | 0, 0, 0 |
| CSS locators in specs | 1 (one A run); the rest are role, label or text, or kit helpers |
| Each criterion as an `expect` message | 27 of 27 |
| A cookie, storage or auth header read through the browser tool; a password typed | 0; 0 |
| The browser signed in by file (`npm run session`, then the login code) | 4 of 4 runs that opened it |
| Scoped look: snapshots with `target` or `depth`, `browser_find`; screenshots | 5 snapshots and 2 finds over 3 runs; 0 screenshots |
| The run-code action used only for the login | 1 of 4: the other 3 also clicked through it, and one made its test data through `page.request` five times |
| Discovery specs | 0 (the audit's one hit, C-106-t2, is a login helper whose text says "probe") |

## What this shows, and what it does not

- **Confirmed: plan 071 works as built.** The browser tool starts per agent, headless and isolated. It signs in from the saved login without a credential, a recipe-covered flow is explored in only 1 of 6 runs, a 4-call look (§1 of the method), and an uncovered one is explored with scoped looks and no screenshot. Specs keep every practice, and the kit's bounded timeouts and evidence work. Quality held: 27 of 27 right.
- **Confirmed on reds and time: the helpers serve better than docs alone.** Against the same knowledge as docs:
  - **Reds.** The helper arms had no spec red in 18 runs, against 6 of 9 runs for docs.
  - **Time.** The helper arms took 17 to 25% less time (main round: 1.5 and 1.6 minutes against 2.0; no recipe: 2.3 and 2.4 against 2.9).
  - **Calls and tokens.** On these, the helpers win only in the main round: 18.5 and 19 calls against 24, 53k and 54k tokens against 64k. In the no-recipe round, B, which explored, used more calls than docs (29 against 26), and tokens were even (68k to 74k).

  The docs runs lost time in three ways a helper does not:
  - **A fact copied wrong.** The create call answers 201, and the docs said 200, which cost 3 runs a red. A helper is code its own green specs run, so its facts cannot drift that way.
  - **A login written again.** Each docs run wrote its own login setup, and 2 of its reds came from that setup.
  - **Shared data swept.** One docs run removed other runs' records with a tag-wide sweep.

  Progressive disclosure still matters, but as docs that route to helpers (the kit's README, brief and recipes), not as docs that replace them.
- **Probable: recipes are the largest lever measured.** On DESK-107 and 108 alone, removing the flow's recipe added 0.6 to 0.75 minutes to every arm, about 25 to 50%. That compares 4 runs against 3 for arms A and C, and 2 against 3 for B, whose two stalled runs are left out. The Kit retro, which turns a run's new flow into a helper and a recipe (`references/retro.md`), is where that time is won back.
- **Confirmed: with a recipe, the MCP is not used, and should not be.** 5 of 6 B main runs did not open it, by the rule. One looked at the Closed tab in 4 calls.
- **Probable: the MCP did not make a proof faster on this fixture.** Without a recipe, B explored in 3 of 3 runs, had no red, and matched A's time (2.4 against 2.3 minutes). It used more calls and context (29 against 18 calls, 85k against 75k). A, without a browser, read the app's source (`public/app.js`) and also had no red. The desk app's source is one small file and its traps are few. The case for the MCP is a real app, where the source is large and the screen's behaviour is only seen at run time. That is plan 071 slice 6's measure on a real client project, not this fixture's.
- **Probable: the bounded timeouts do not show here.** No run had a locator or wait red at head, so `actionTimeout` never fired. The base reds wait out the `expect` timeout (10 s) in every arm. A green kit runner call takes 5.5 to 8.3 s more than a plain Playwright one (medians 21 to 26 s against 15 to 18 s). Probably that is the kit's setup project and teardown sweep, which run on every invocation; the cause was not measured.
- **Confirmed: the docs arm never used the browser tool** (0 of 9). It read the app's source instead, even where the brief named the method.
- **Confound.** Every arm's session loaded the current global rules, R-TEST-05 included; arm A ran without the tool and with the old playbook text. At 1 to 2 trials per cell, differences under about half a minute are within noise.

## Findings (for a later delivery; [R-SCOPE-03])

| # | Finding (evidence) | Change |
|---|---|---|
| 1 | The browser tool rebuilt test data through `page.request` five times (B-108-nr-t1) and clicked through run-code in 3 of 4 runs, where the method keeps run-code for the login | A kit command that runs a helper for the browser tool, such as `npm run session -- <identity> --make <kind>`, which makes a record through `records.create` and prints its id and route; the method names it and keeps run-code for the login |
| 2 | 7 runs, across all arms, redirected a log into the output folder before it existed | `run.mjs` already writes the log; the kit README and `writing-a-spec.md` say not to redirect, or the runner prints the folder first |
| 3 | A green kit runner call takes 5.5 to 8.3 s more than a plain one, probably the setup project and teardown sweep each time (to measure first) | Plan 068 slice 2 (`proof`): skip the setup while the saved login is fresh (`--no-deps`) and sweep once at the end |
| 4 | `Toast` assertions take no message, so runs assert the toast's locator by hand to carry the AC id, or call it wrongly first (A-106-t1, A-106-t2, A-108-t1, B-108-t1; iteration 3 finding 2) | Page-object assertions take an optional message (Core template) |
| 5 | A heredoc waited on stdin (a `python -` edit in B-107-t2, a spec write in B-108-t2), hit the tool's 120 s limit, went to the background, and the non-interactive session idled about 9 minutes until it ended: about 10 minutes lost in 2 of 6 B main runs. It is the shell trap of iteration 2 | The agents' body: write files with the Write tool, never through a heredoc or an interpreter reading stdin; give a long command its own timeout instead of letting it go to the background |
| 6 | The eval's second round overlapped the first on arm B for a few minutes, so those login counts are approximate | `scripts/drive.mjs` takes every queue at once, so one scheduler keeps one run per arm |

## Rerun (iteration 4)

1. `node scripts/servers.mjs` starts the grading head (4501), a build head (4510), one head per arm (4511 to 4513) and the three bases (4526 to 4528); `node scripts/servers.mjs stop` stops them by PID.
2. Build the kit with `briefs/build-brief.md` into `<eval>/kit` (a headless `claude -p --agent eos-executor` session), then the docs with `briefs/docs-brief.md`. For arm A:
   - `git worktree add --detach <eval>/core-pre dc47c63` gives the rules before plan 071;
   - copy `core-pre/agents/eos-executor.md` to `~/.claude/agents/eos-executor-pre071.md` with `name: eos-executor-pre071` (remove it afterwards);
   - kit A is a clone of the kit with `pre071.patch` applied and committed.

   The no-recipe copies `kit-nr` and `docs-nr` come from `briefs/ablate-brief.md`; `kit-A-nr` is `kit-nr` with the same patch.
3. Warm A and B with one `npm run smoke` on their heads. Then `node scripts/prep.mjs` and `node scripts/drive.mjs queue.json`, and the same with `prep-nr.mjs` and `queue-nr.json`.
4. `node scripts/grade-all.mjs`, `node scripts/metrics-all.mjs`, `node scripts/summary.mjs`. Scripts read `EVAL_DIR`, by default `<tmp>/eos/eval-071`, and the transcripts from `CLAUDE_CONFIG_DIR` (default `~/.claude`).

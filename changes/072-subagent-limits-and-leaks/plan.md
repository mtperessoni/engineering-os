# Plan 072: subagent limits that help, no leaked process, only the context a subagent needs

Status: the owner said yes on 2026-12-07 ("siga em frente ... criar um plano e corrigir esses pontos"). Slice 1 (size S: two Markdown lines and their tests) ships with this plan; slices 2 to 4 each wait for the owner's yes on their sheet ([R-DEL-02]). The plan as a whole is size L ([R-DEL-05]), since slice 2 may change a rule: its design review runs on slices 2 to 4 before slice 2's sheet, and is linked here.

**Request** (Portuguese, translated): audit a parallel bug-resolution session that went wrong, and fix it. Do not make the process rigid: for each limit, check how much it helps and how much it gets in the way. Make a plan and fix these points, so that no process leaks and subagents run the right way, with only the context they need.

**Principle.** A limit stays only where the data shows it pays. Where a limit fires without changing the outcome, it is relaxed or removed, not given an exception. No new gate, hook or blocking check ([prefer lean tooling]); an audit reads what happened afterwards.

## Why

The audited run: a bug-resolution run of project `a` on 2026-12-07 (its record is in the Vault). Its reproducer (`eos-executor`) was told to do the context map (step 7), add an identity to the kit, run the readiness probe for two logins, create the test data through the UI, then explore, write the reload-loop spec, run it and record G1. It reached the ceiling of about 60 calls (69 calls, 9 minutes) with 0 attempts. The stall stop of plan 057 (`p1-reproduce.md`, ceiling while G1 is not red) then failed G1 and asked the owner, who answered "go on with the recommendations", which was the plain hand-over of contract §4b (confirmed, run ledger E-S9-3, G-REPRO answer).

Ceiling hand-overs across the Vault's run records (2026-12-07, 299 work items, a dispatch and its hand-overs counted once, from `subagents/*-brief.md` and `*-state-<k>.md`; [M] measured):

| Dispatch | Work items | Hit the ceiling at least once | More than 2 hand-overs | Hand-overs |
|---|---|---|---|---|
| investigate / reproduce | 39 | 14 | 3 | 25 |
| build | 7 | 5 | 2 | 13 |
| tests | 15 | 8 | 1 | 11 |
| fix | 30 | 4 | 2 | 8 |
| prove | 7 | 3 | 1 | 6 |
| reviews, maps, plan drafts, diagnoses, judges, QA | 201 | 0 | 0 | 0 |

What it says (probable until slice 2 measures it):
- The ceiling never fires on reading or judging work; it fires on 13% to 71% of the doing work items (fix 4 of 30, build 5 of 7).
- "At most 2 hand-overs, then stop and ask" (contract §4b) was passed in 9 work items, up to 6 hand-overs, without a stop: the limit is not what the runs do. Either it does not help, or it is unclear.
- What a hand-over costs (the successor's re-reading before its first useful call) and what it saves (the context a single long agent would carry) is not measured yet.

Browser processes (confirmed, process table 2026-12-07 12:2x): every `claude.exe` starts one `browser` server pair (`tools/browser/mcp-server.mjs` and its `@playwright/mcp` child, about 135 MB) about a second after it starts, whether or not a subagent ever uses it, because `agents/eos-executor.md` and `eos-investigator.md` declare it in `mcpServers`. A dispatch starts a second pair (12:16:41, the second reproducer). Each pair ends with its session or agent; the only headless Chrome alive belonged to the running reproducer. No orphan was found. The claim "the server stays alive after the subagent" in the run's hand-back read the session's own pair (pid 26328) as the subagent's.

Kit traps the reproducer found: `browser_snapshot` and `browser_take_screenshot` with a `filename` wrote into the client's main checkout (Core gap, slice 1); `npm run session` is missing from project `a`'s kit, built before plan 071 (the kit's next `/e2e-kit` harvest); `run.ps1`'s env regex misses one identity's variables (project `a`'s kit, its Kit retro). The last two are not Core's.

## Slices

### Slice 1: the stall stop needs an attempt; no file into the checkout

- `bug-resolution/references/phases/p1-reproduce.md`: the stall stop fires only when `evidence/repro/attempts.md` holds at least one attempt. With none, the ceiling went on setup and the next reproducer continues as contract §4b says, with no owner question.
- `_shared/browser-testing.md`, Look cheaply: a snapshot or screenshot never takes a `filename`.
- Tests: `bug-resolution-skill.test.mjs`, `explore-then-codify.test.mjs`, written red first.

### Slice 2: measure each limit, then keep, relax or remove it (read-only, then one owner sheet)

From transcripts and ledgers of the runs above, with a script kept in `measure/` (no project named in it), per limit:
- **Ceiling of about 60 calls** ([R-AGT-02], contract §4b, `agents/eos-*.md`): the context size at the ceiling; the successor's calls and tokens before its first new step; whether the step finished in fewer minutes with or without a hand-over. Candidates: keep, raise to the harness's `maxTurns`, or count context tokens instead of calls.
- **At most 2 hand-overs**: what the runs past it did after the third (finished, abandoned, repeated work). Candidates: keep and say it in the brief, or remove.
- **Stall stop** (plan 057, as amended in slice 1): runs where it fired with attempts, and whether the owner's answer differed from the recommended unblock.
- **Attempts ceiling** (5 attempts or 15 minutes per method, `reproduction.md` §4): reds reached after attempt 5 in runs that went on.

Output: a table per limit (fired, changed the outcome, cost) and one owner sheet with a recommendation each. Changes ship only with that yes.

### Slice 3: no leaked browser, and no idle one

- Confirm when a dispatch's pair ends (watch the running reproducer's pid 39904 after it returns), and that a hand-over closes its Chrome.
- The idle pair per session: `mcp-server.mjs` starts its `@playwright/mcp` child at the first tool call, answering `initialize` and `tools/list` from the pinned version's cached tool list, so a session that never browses holds about 25 MB instead of 135 MB. Only if slice 2's owner sheet keeps the agents' inline server; the test is the wrapper's own (`mcp-server.test.mjs`).
- Check whether a `filename` on `browser_network_requests` lands in the workspace root too; `browser-testing.md` says it stays in the tool's folder.

### Slice 4: the reproducer gets only the work and the context it needs

From slice 2's numbers on where the reproducer's calls go (in the audited run: map, kit identity, probe and test data before the first attempt): decide whether the readiness probe and the test data move back to the main thread's step 8, which already owns the pre-flight, or stay in the brief with their own budget line. Check the brief's read list against what the dispatches actually opened. No new rule: the template `assets/investigate-brief.md` and `p1-reproduce.md` only.

## Out of scope

- Project `a`'s kit (`run.ps1`, `npm run session`): its Kit retro and harvest.
- The run in progress, which loaded the earlier text.
- Plan 057's grader in `changes/057-plan-to-execution-speed/measure/`, which counts a setup hand-over as a second investigator; slice 2's script replaces it for this question.

## Log

- 2026-12-07, slice 1: tests red (2 failing, 51 passing), then green; the slice's test files and every test that reads the touched files, 95 of 95. Review 1/5 (one round, Markdown only, [R-REV-01]): 10 findings, 1 High (a client ticket key in Core text), all fixed. Recheck of the High: no client key, identity variable or client domain term in the three changed files (grep, 0 each); slice tests 95 of 95 again.

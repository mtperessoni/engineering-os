# Plan 100, S1: the e2e cost baseline, with a playbook and without one

Measured on 2026-12-17. Windows: (a) playbook runs (bug-resolution, feature-development, ticket-tester) whose ledger starts from 2026-12-12 to 2026-12-17; (b) Claude Code sessions of the last 30 days (2026-11-17 to 2026-12-17) that invoked no playbook and ran an e2e runner. Later slices compare after-runs against this file. The whole measure is one command, from this folder: `node measure.mjs 2026-12-12 <to date> 30 "<label>"` (about 40 seconds, hidden child processes, one heavy step at a time). It rewrites `baseline-runs.json` (committed aggregates) and `tables.md`; every table below is `tables.md`, recomputed from `baseline-runs.json` alone with `node baseline.mjs`.

## Method

- **Scripts.** Plan 088's `build-runs.mjs`, `analyze.mjs`, `export-runs.mjs` and `baseline.mjs`, adapted: both transcript roots (`~/.claude/projects` and every Orca Claude profile's `home/projects`, `roots.mjs`); `analyze.mjs` also reads a plain session (no ledger) and adds cost, token classes and calls by class; `build-sessions.mjs` is new; `measure.mjs` runs the chain. The changes to `analyze.mjs` against 088's file are its diff with `changes/088-e2e-speed-from-research/measure/analyze.mjs`.
- **Window (a).** `build-runs.mjs` takes the Vault runs of the three playbooks whose ledger starts in the dates; their sessions are the ledger's session ids, with the subagent transcripts that start inside the run.
- **Window (b).** `build-sessions.mjs` takes every main transcript touched in the last 30 days, in the project folders the Vault runs come from (the folders of every run of the Vault projects that have a window-(a) run, plus sibling worktree folders of the same repository). It drops sessions that are in a Vault run ledger and sessions with a Skill call, a `/command` or an expanded skill body for bug-resolution, feature-development, ticket-tester or product. A session counts when it ran `playwright test`, the kit's `run.mjs`/`npm run run`, or a browser MCP tool; sessions whose only e2e evidence is a node browser script or a `.ps1` runner are counted apart (bAll).
- **E2e window.** The same rule in both windows (plan 088's): the transcripts' e2e calls (runner, browser tool, spec edits, setup near them) are clustered with a gap of 10 minutes; a subagent named for e2e, tests, proof or the kit counts whole. Wall minutes are first to last e2e call; active minutes are the sum of the clusters (idle gaps over 10 minutes, owner waits and nights cut). The first call opens the window and the last closes it.
- **Turns and cost.** A turn is one assistant message (its streamed lines counted once, by message id) inside the window, in the main thread and in every subagent transcript of the run or session. Cost is the transcript's own token usage at the list prices of `prices.mjs` (a copy of the cockpit's table, prices as of 2026-11-03): an estimate at list price, not a bill, and a subscription is not billed this way. Token classes are shown beside it: fresh input, cache write, cache read, output. No turn was unpriced.
- **Classes.** Each tool call in the window is classed by its tool and command (`analyze.mjs`, `classOf`): spec run red or green (by the run's outcome), browser tool, method docs read (Skill call, Read/Grep/Glob or a shell read of `playbooks/**`, the engineering OS `docs`, `shared` or `rules`, a skill's `references`, `assets`, `_shared`), kit ceremony (`npm run brief|learn|catalog|retro`, kit-retro-clone, kit card), run records (ledger, log, checks, verify scripts, state, evidence, writes under the Vault ticket folder), setup (server, build, install, login, env, port and process checks, the kit's stack, session and smoke scripts), subagent dispatch and hand-over (Agent, Task, SendMessage; in window (a) also the main thread's calls inside the e2e span), write/edit spec and helpers, read and search code, edit other files, waiting and polling, other shell, other tool. A turn with no tool call is a model-only turn. The cost share of a class gives each turn's cost to the class of the call it issued (split evenly across several).
- **Tests.** The tables give median and IQR per run or session (quartiles interpolated). The comparison adds a Mann-Whitney rank-sum z and two-sided p (normal approximation, ties by midrank, no tie correction), a weak guide at these sizes.

## Limits

- **n.** Window (a) has 9 runs (bug-resolution 7, feature-development 2, ticket-tester 0: no ticket-tester run started in the window) from one Vault project, all between 2026-12-15 and 2026-12-17. Window (b) has 22 sessions (39 with node browser scripts and `.ps1` runners). The Vault holds 98 more runs of these playbooks from before 2026-12-12: they are outside the window by the brief. n is too small for most differences to be told from noise: of the 17 comparison rows, three give p under 0.1 (model-only turns, browser tool calls, cache write tokens), none under 0.05, and the wall minutes and the cost per turn are at 0.10.
- **The groups are not matched.** A playbook run is a whole ticket; a plain session is whatever the owner did and also ran e2e in (some use it for a quick check, some for a long loop). Window (b) spans 30 days and several kit states; window (a) spans three days. The IQRs of (b) are wide.
- **The e2e window is not the whole cost.** A playbook loads its method before the first e2e call and writes its summary after the last, so those classes (method docs read, kit ceremony, part of run records) are under-counted in a window-only measure. The whole run or session cost is shown beside it: the window is a median of 34% of a playbook run's cost and 31% of a plain session's.
- **Class labels are heuristic** (plan 071 measured 60% agreement with a hand check for its category labels; this classifier is a rewrite of it, not hand checked beyond a sample of "other shell" commands that moved most of them into read, setup and edit). Counts of calls and turns are measured; class shares are probable.
- **Cost is an estimate.** List prices as of 2026-11-03, cache writes at the 5-minute rate unless the transcript says 1 hour; a model with no price would be unpriced (none was).
- **Folders.** The project folders of window (b) are derived from the Vault runs (14 folders found, same repository family under the same root folder; no root folder is named in the code); a repository worked from a folder that matches neither rule is missed. 161 other sessions of the last 30 days sit outside the family; 66 sessions are in a Vault run ledger; 13 invoked a playbook; of the 421 left that mention an e2e tool in their text, 39 made an e2e call.
- **Privacy.** `baseline-runs.json`, `tables.md` and this file hold counts and minutes only: no ticket key, client or project name, command text, URL or path. The raw intermediates (`runs.json`, `sessions.json`, `results.json`, `sessions-results.json`, `*.out`, `other-shell.txt`) hold such text and are listed in `.gitignore`. Transcripts live 30 days (Claude's own cleanup), so a re-run of window (b) later finds fewer sessions.

## Tables (`tables.md`)

Label: S1 baseline 2026-12-17. Prices as of 2026-11-03 (list price, an estimate: not a bill). Plain-session candidates read: 421; with an e2e runner call: 22 (39 counting node browser scripts and .ps1 runners); playbook runs with an e2e window: 9.

### Window (a): playbook runs

n = 9 (feature-development 2, bug-resolution 7); started 2026-12-15 to 2026-12-17; runs that share a session: 0; unpriced turns: 0.

| Measure, per run or session | n | median | IQR |
|---|---|---|---|
| E2e window, wall minutes (first to last e2e call) | 9 | 138 | 72.9-191 |
| E2e window, active minutes (activity clusters, idle gaps over 10 min cut) | 9 | 56.2 | 34.6-66.2 |
| Turns (assistant messages) in the window | 9 | 135 | 105-158 |
|   of which model-only turns (no tool call) | 9 | 5 | 2-7 |
| Tool calls in the window | 9 | 151 | 126-192 |
| Spec runs (red + green) | 9 | 10 | 5-12 |
|   of which red | 9 | 5 | 4-6 |
| Browser tool calls | 9 | 7 | 5-10 |
| Cost in the window, USD at list price (estimate) | 9 | 6.6 | 5.8-7.2 |
| Cost per turn, US cents | 9 | 4.5 | 3.9-5.7 |
| Tool calls per turn | 9 | 1.1 | 1.1-1.2 |
| Tokens, fresh input, thousands | 9 | 0.3 | 0.2-0.3 |
| Tokens, cache write, thousands | 9 | 583 | 322-925 |
| Tokens, cache read, thousands | 9 | 17746 | 15597-27067 |
| Tokens, output, thousands | 9 | 108 | 92.8-148 |
| Whole run or session, turns (context: the window is part of it) | 9 | 418 | 372-668 |
| Whole run or session, cost USD (context) | 9 | 19.1 | 16.6-43 |
| Whole run, wall minutes (ledger first to last entry) | 9 | 235 | 109-338 |
| Whole run, active minutes (wall minus owner waits) | 9 | 228 | 107-286 |
| E2e window share of the whole run or session cost, % | 9 | 34.3 | 20.4-44 |

Calls by class (pooled over the 9; the cost share attributes each turn's cost to the class of the call it issued, split evenly when it issued several; a turn with no call is a model-only turn):

| Class | median calls per run | IQR | pooled calls | share of calls | share of cost | share of turns |
|---|---|---|---|---|---|---|
| spec run red | 5 | 4-6 | 51 | 3.4% | 2.6% | 3.3% |
| spec run green | 3 | 2-5 | 31 | 2.1% | 1.8% | 2.3% |
| browser tool | 7 | 5-10 | 87 | 5.9% | 3.1% | 5.9% |
| method docs read | 3 | 2-3 | 24 | 1.6% | 0.6% | 1.1% |
| kit ceremony | 2 | 0-3 | 16 | 1.1% | 1.3% | 1.1% |
| run records | 36 | 28-47 | 311 | 21% | 20.3% | 21.3% |
| setup | 6 | 5-14 | 90 | 6.1% | 8.9% | 6.5% |
| subagent dispatch and hand-over | 14 | 8-18 | 120 | 8.1% | 8.8% | 8.8% |
| write/edit spec and helpers | 6 | 6-12 | 73 | 4.9% | 4.5% | 3.6% |
| read and search code | 39 | 34-60 | 457 | 30.9% | 26.7% | 27.7% |
| edit other files | 2 | 1-5 | 68 | 4.6% | 5% | 3.9% |
| waiting and polling | 2 | 0-9 | 46 | 3.1% | 3% | 3.5% |
| other shell | 8 | 6-12 | 93 | 6.3% | 10.4% | 6.8% |
| other tool | 2 | 1-2 | 13 | 0.9% | 0.4% | 0.8% |
| model-only turns (no call) | 5 | 2-7 | 43 turns | - | 2.6% | 3.3% |

Pooled: 1480 calls, 1290 turns, 65.43 USD in the windows; tokens pooled (thousands): fresh 2.7, cache write 9210, cache read 199876, output 1209.

Per playbook (median):

| Playbook | n | e2e active min | turns | cost USD | spec runs |
|---|---|---|---|---|---|
| feature-development | 2 | 46.5 | 116 | 6.43 | 8.5 |
| bug-resolution | 7 | 56.2 | 151 | 6.58 | 10 |

### Window (b): plain sessions that ran an e2e runner

n = 22; started 2026-11-17 to 2026-12-17; runs that share a session: 0; unpriced turns: 0.

| Measure, per run or session | n | median | IQR |
|---|---|---|---|
| E2e window, wall minutes (first to last e2e call) | 22 | 46.1 | 8-96.4 |
| E2e window, active minutes (activity clusters, idle gaps over 10 min cut) | 22 | 30.3 | 5.7-56.3 |
| Turns (assistant messages) in the window | 22 | 81.5 | 33.8-189 |
|   of which model-only turns (no tool call) | 22 | 2 | 0-5 |
| Tool calls in the window | 22 | 101 | 37.5-260 |
| Spec runs (red + green) | 22 | 6.5 | 1-23 |
|   of which red | 22 | 2 | 0-10.3 |
| Browser tool calls | 22 | 0 | 0-8.5 |
| Cost in the window, USD at list price (estimate) | 22 | 5.3 | 1.4-8.4 |
| Cost per turn, US cents | 22 | 6.1 | 4.5-7.2 |
| Tool calls per turn | 22 | 1.2 | 1-1.4 |
| Tokens, fresh input, thousands | 22 | 0.2 | 0.1-0.4 |
| Tokens, cache write, thousands | 22 | 150 | 28.8-901 |
| Tokens, cache read, thousands | 22 | 16118 | 4941-30642 |
| Tokens, output, thousands | 22 | 56.6 | 9.6-221 |
| Whole run or session, turns (context: the window is part of it) | 22 | 183 | 90.5-742 |
| Whole run or session, cost USD (context) | 22 | 13.4 | 5.1-46.5 |
| E2e window share of the whole run or session cost, % | 22 | 30.6 | 17.3-54.9 |

Calls by class (pooled over the 22; the cost share attributes each turn's cost to the class of the call it issued, split evenly when it issued several; a turn with no call is a model-only turn):

| Class | median calls per run | IQR | pooled calls | share of calls | share of cost | share of turns |
|---|---|---|---|---|---|---|
| spec run red | 2 | 0-10.3 | 217 | 3.7% | 3.2% | 4.7% |
| spec run green | 3 | 1-14 | 307 | 5.2% | 4.4% | 6.5% |
| browser tool | 0 | 0-8.5 | 214 | 3.7% | 2.9% | 4.1% |
| method docs read | 0 | 0-12.5 | 307 | 5.2% | 6.2% | 5% |
| kit ceremony | 0 | 0-3.8 | 55 | 0.9% | 1% | 1% |
| run records | 1 | 0-3.8 | 363 | 6.2% | 5.9% | 8.3% |
| setup | 4 | 0.3-13 | 269 | 4.6% | 4.5% | 5.5% |
| subagent dispatch and hand-over | 0.5 | 0-22 | 288 | 4.9% | 7.8% | 4.8% |
| write/edit spec and helpers | 19 | 1-43.3 | 1073 | 18.3% | 13.1% | 10.2% |
| read and search code | 22.5 | 4-94.5 | 1422 | 24.3% | 25.7% | 27.9% |
| edit other files | 2 | 0-17.5 | 527 | 9% | 8.1% | 4.9% |
| waiting and polling | 0.5 | 0-2 | 45 | 0.8% | 0.7% | 0.9% |
| other shell | 10.5 | 0.5-38.5 | 637 | 10.9% | 12.1% | 12.1% |
| other tool | 1 | 0-2 | 137 | 2.3% | 1.5% | 1.6% |
| model-only turns (no call) | 2 | 0-5 | 117 turns | - | 3% | 2.7% |

Pooled: 5861 calls, 4321 turns, 241.52 USD in the windows; tokens pooled (thousands): fresh 9, cache write 12181, cache read 713458, output 4235.

### With a playbook (a) against without one (b)

Sensitivity sets: (b3) is (b) with at least 3 spec runs and browser calls together and 3 calls outside dispatch: n = 15 of 22; (bAll) adds the sessions whose only e2e evidence is a node browser script or a .ps1 runner.

| Measure (median, per run or session) | (a) n=9 | (b) n=22 | (b3) n=15 | (bAll) n=39 | (a) / (b) | rank-sum z, p (a vs b) |
|---|---|---|---|---|---|---|
| E2e window, wall minutes (first to last e2e call) | 138 | 46.1 | 56 | 46 | 3 | 1.65, 0.1 |
| E2e window, active minutes (activity clusters, idle gaps over 10 min cut) | 56.2 | 30.3 | 46.2 | 14.4 | 1.85 | 1.52, 0.13 |
| Turns (assistant messages) in the window | 135 | 81.5 | 84 | 55 | 1.66 | 1.2, 0.23 |
| of which model-only turns (no tool call) | 5 | 2 | 2 | 1 | 2.5 | 1.7, 0.09 |
| Tool calls in the window | 151 | 101 | 103 | 76 | 1.5 | 0.78, 0.43 |
| Spec runs (red + green) | 10 | 6.5 | 17 | 5 | 1.54 | 0.15, 0.88 |
| of which red | 5 | 2 | 8 | 1 | 2.5 | 0.46, 0.65 |
| Browser tool calls | 7 | 0 | 0 | 0 | - | 1.7, 0.09 |
| Cost in the window, USD at list price (estimate) | 6.6 | 5.3 | 5.6 | 3.7 | 1.24 | 0.52, 0.6 |
| Cost per turn, US cents | 4.5 | 6.1 | 5.9 | 6 | 0.74 | -1.65, 0.1 |
| Tool calls per turn | 1.1 | 1.2 | 1.2 | 1.2 | 0.94 | -0.96, 0.34 |
| Tokens, fresh input, thousands | 0.3 | 0.2 | 0.2 | 0.1 | 1.66 | 1.33, 0.18 |
| Tokens, cache write, thousands | 583 | 150 | 151 | 108 | 3.88 | 1.87, 0.06 |
| Tokens, cache read, thousands | 17746 | 16118 | 21508 | 12802 | 1.1 | 0.52, 0.6 |
| Tokens, output, thousands | 108 | 56.6 | 57.9 | 55.2 | 1.9 | 0.83, 0.41 |
| Whole run or session, turns (context: the window is part of it) | 418 | 183 | 159 | 187 | 2.29 | 1.18, 0.24 |
| Whole run or session, cost USD (context) | 19.1 | 13.4 | 12.4 | 14.6 | 1.43 | 0.7, 0.49 |

Share of calls and of cost by class, pooled (points: (a) minus (b)):

| Class | calls (a) | calls (b) | points | cost (a) | cost (b) | points |
|---|---|---|---|---|---|---|
| spec run red | 3.4% | 3.7% | -0.3 | 2.6% | 3.2% | -0.6 |
| spec run green | 2.1% | 5.2% | -3.1 | 1.8% | 4.4% | -2.7 |
| browser tool | 5.9% | 3.7% | 2.2 | 3.1% | 2.9% | 0.2 |
| method docs read | 1.6% | 5.2% | -3.6 | 0.6% | 6.2% | -5.5 |
| kit ceremony | 1.1% | 0.9% | 0.1 | 1.3% | 1% | 0.3 |
| run records | 21% | 6.2% | 14.8 | 20.3% | 5.9% | 14.5 |
| setup | 6.1% | 4.6% | 1.5 | 8.9% | 4.5% | 4.4 |
| subagent dispatch and hand-over | 8.1% | 4.9% | 3.2 | 8.8% | 7.8% | 1 |
| write/edit spec and helpers | 4.9% | 18.3% | -13.4 | 4.5% | 13.1% | -8.6 |
| read and search code | 30.9% | 24.3% | 6.6 | 26.7% | 25.7% | 1 |
| edit other files | 4.6% | 9% | -4.4 | 5% | 8.1% | -3.1 |
| waiting and polling | 3.1% | 0.8% | 2.3 | 3% | 0.7% | 2.2 |
| other shell | 6.3% | 10.9% | -4.6 | 10.4% | 12.1% | -1.7 |
| other tool | 0.9% | 2.3% | -1.5 | 0.4% | 1.5% | -1 |
| model-only turn | - | - | - | 2.6% | 3% | -0.4 |


## With vs without: what the numbers support

Labels: **confirmed** is a count, minute or cost read from the transcripts; **probable** rests on a heuristic class label, on a small n, or on a difference the rank-sum test cannot separate from noise.

1. **Per-window size, playbook against plain** (medians, (a) n=9, (b) n=22). Active e2e minutes 56.2 against 30.3; turns 135 against 81.5; cost 6.6 against 5.3 USD; spec runs 10 against 6.5. The medians are confirmed. That a playbook run costs more per e2e window than a plain session is probable at best: the ratios are 1.24 (cost) to 1.85 (active minutes), p between 0.13 and 0.6, and the groups are not matched. The whole run or session costs 19.1 against 13.4 USD (median; probable, p 0.49).
2. **A playbook turn is cheaper, not a longer one** (probable, p 0.10). 4.5 US cents per turn against 6.1, and 1.1 against 1.2 calls per turn. The likely reason is the playbook's subagents, which start with a smaller context than a long main-thread session; this was not tested.
3. **The visible playbook overhead in the window is run records** (probable: class labels). They are 21% of the calls and 20% of the cost in window (a), against 6% and 6% in (b): 14.8 points of calls. Dispatch and hand-over (8.1% against 4.9%), setup (6.1% against 4.6%) and waiting and polling (3.1% against 0.8%) add a few points each. Method docs and kit ceremony are 2.7% of calls in (a), against 6.1% in (b), because a playbook reads its method before the e2e window opens: that overhead is outside this measure and sits in the whole-run cost (a window is 34% of a playbook run's cost, 31% of a plain session's).
4. **Without a playbook, the work goes to writing and editing** (probable). Writing or editing spec, helper and other files is 27.3% of calls and 21.2% of cost in (b), against 9.5% and 9.5% in (a); read and search code is 30.9% of calls in (a) against 24.3% in (b).
5. **Playbook runs use the browser tool far more** (confirmed counts, p 0.09): 8 of 9 runs against 7 of 22 sessions made a browser tool call; median 7 against 0.
6. **Playbook spec runs are more often red** (confirmed counts, class by outcome probable): 51 of 82 spec runs red (62%) against 217 of 524 (41%) in (b). In both, red and green spec runs together are 5.5% to 8.9% of calls and 4.4% to 7.6% of cost: the loop around the runs (reading, run records, dispatch, model turns), not the runs, holds most of the cost.
7. **The model turn with no tool call is a small share** (confirmed: 3.3% of turns in (a), 2.7% in (b); 2.6% and 3.0% of cost). The cost is in turns that call a tool, and read and search code is the largest class in both (26.7% and 25.7% of cost).
8. **Where the cost is, in tokens.** Cache reads are 95.6% of the input tokens by count in (a) (199.9 million of 209.1 million) and 98.3% in (b) (713.5 million of 725.7 million); output tokens are 0.6% of all tokens in both. The cost by token class is not split here: the cost column is the sum over the token classes at list price.

## What this baseline is for

The after-runs (plan 100's later slices) compare against these rows: the same command with the later dates gives the same tables for the after window, and the comparison is median against median by class. The largest identified target in window (a) is the run-records class (21% of calls, 20% of cost), then setup and dispatch (6.1% and 8.1% of calls). With n of 9 and 22 the after-measure needs at least the same n and should be read with the rank-sum guide, not with the medians alone.

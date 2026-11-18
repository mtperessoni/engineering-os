# Plan 057: from plan to proof, faster

Status: approved 2026-11-18. The owner asked for a plan with clear goals, and for an agent loop that runs it to the end: "Crie um plano com metas claras e faça um agent loop até me retornar tudo pronto". That answer took the recommended option of each question on the analysis sheet: 1A write this plan; 2A pilot slices 1, 2 and 4 in the field and evaluate slice 3 offline; 3A start with the e2e slice. Size L ([R-DEL-05]): the design review is the review of this file, before any slice starts.

## Why

On 2026-11-18 the owner asked whether the plan phase should read every file the change needs, so execution would not explore again. A measurement of 13 bug-resolution runs (2026-11-12 to 17) and 6 feature-development runs (2026-11-09 to 17), from their ledgers and session transcripts, answers it. Market practice is in [research.md](research.md).

| | bug-resolution | feature-development |
|---|---|---|
| Active minutes, median (plus owner wait) | 54 (+10) | 101 (+16) |
| Cost per run, median, list price | $16.35 | $21.04, 90 % on the deep tier |
| Dominant phase | investigation: 41 % of time, 38 % of cost | Tests (e2e): 55 % of time, 33 % of cost |
| Plan or go-ahead phase | 1 % of time | 2 % of time |
| Hand-off from plan to execution | cheap: 2.7 min and $0.49 to the first edit, 2 files re-read | weak: 1 file shared with the map; Build reads 3 new files before its first edit; 3 of 5 runs opened an owner question or reopened the plan after it passed |
| Run records and documents | 37 % of cost | 29 % of cost |

Times, calls and gates are confirmed from the records; the split of commands into kinds and the file matching by path are probable. Prices for one balanced-tier model were assumed, because `tools/cockpit/prices.mjs` has no row for it (reported below).

What this means:

1. **Planning is not where the time goes.** Reading every file at plan time would move reads to the expensive tier and save little: the bug hand-off already costs under 3 minutes. The owner's idea pays only in feature-development, where the map and Build read different files.
2. **The e2e loop is the largest sink.** The worst runs made 32 and 64 e2e invocations; one used 5 e2e subagents. The cost was a harness that was not ready (login, data, server), not the tests' runtime. Data hunting took a median of 16 minutes per feature run; server starts and port waits took 5 to 15 minutes in the heavier runs.
3. **Investigation is costly when it does not converge.** 4 of 13 bug runs needed a second investigation subagent; 3 stopped without a reproduction, one after 147 active minutes and $28.
4. **Records are the second lever,** and plan 056 owns them (Coordination).

Practice that backs the slices (research.md): exact edit locations for the executor (+4 to 8 points resolved, faster runs); a strong planner with a cheaper executor (about 14 times cheaper at better quality); affected tests while iterating and the whole set once; plan weight scaled to the change; every workflow change evaluated on fixed cases with repeated trials.

## Goals

Each goal belongs to one slice and is read from the phase that slice changes, so slices that land together can still be kept or reverted one by one. The grader of slice 5 measures them on the first 3 field runs after the slices land, against the baseline above, before their transcripts are deleted (30 days). A slice is kept when its goal holds with no quality loss; otherwise it is reverted or reworked.

- **G1, e2e loop (slice 1):** feature Tests phase at most 30 active minutes (from 55), compared only with baseline runs whose e2e subagent ran on the same tier; e2e runner commands per run reported, with no target (worst runs 32 and 64).
- **G2, Build cost (slice 2):** the Build phase's cost and its context size per call, compared only with baseline runs whose main thread ran on the same model. 5 of the 6 baseline feature runs had a deep-tier main thread, and main threads now run on the balanced tier anyway, so the whole-run cost would fall without slice 2. The gain slice 2 owns is that Build no longer runs on the main thread's long context (EFF-22).
- **G3, feature hand-off (slice 2):** Build reads at most 1 file the map did not name before its first edit (from 2 files in 3 calls), and at most 1 of 3 runs opens an owner question after the plan passed (from 3 of 6).
- **G4, investigation tail (slice 3a):** no second investigation subagent dispatched before a red G1 without the owner's answer (0 of 13 baseline runs had one: the only second investigator before a red G1 came after the owner's G-REPRO answer, and 3 more came after a red G1, which this slice keeps). The slice has no measured gain on the baseline (EFF-29). It stays as a guard because it is one bullet, it sends a run that cannot reproduce to the owner as the owner decided (plan 056, O1), and plan 056's slice 1 builds on it.
- **G5, no quality loss (every slice):** review rounds, Critical or High findings, and the share of acceptance items `confirmed`, per run, no worse than on the same 19 baseline runs, which the slice 5 grader measures first.

## Slices

Each slice is one commit series on its own branch and worktree, cut from `main`. Rule and playbook text keeps the efficiency standard ([EFF-29](../../docs/standards/playbook-authoring/efficiency.md)): every new line takes room from another, so a touched file does not grow by more than about 10 %. Each slice records its case red first where a test can hold it ([R-TEST-01]): the playbook text tests in `tools/playbooks/`.

### Slice 1: e2e harness ready before the first spec (G1)

Files: `playbooks/_shared/ac-verify.md` §2 and §3 (the one place the rules are written, [R-SSOT-01]; ticket-tester reads it too), `playbooks/feature-development/references/tests.md` §2 (a reference to it, and cuts), `playbooks/bug-resolution/references/phases/p6-verify.md` (the budget only, kept by the fix subagent that runs step 20), and their tests.

Most of the harness is already written: one e2e subagent continued, the stack from HEAD, one health probe, identities by name, data as a gap. What is missing:

1. **One login per run:** its session state is saved once and every spec and rerun reuses it.
2. **One server per run:** reused by every spec, rerun and ceiling hand-over; restarted only when a code change must be served.
3. ~~A run-level budget of runner commands~~: shipped in `72b697f`, removed on 2026-11-18 (see the log). The per-spec limits of `tests.md` §2 and [R-TEST-03] hold the loop.

Before writing, replay ([EFF-29](../../docs/standards/playbook-authoring/efficiency.md)): classify the e2e commands of the two worst runs as harness, spec or product failures, and say in the slice's commit message how many the change would have saved.

### Slice 2: an edit map, and Build on the balanced tier (G2, G3)

Files: `playbooks/feature-development/SKILL.md` (Read step 3, Map, Build, Review, Validate), `assets/map-brief.md`, `assets/plan.md`, a new `assets/build-brief.md`, [R-AGT-01] in `rules/delivery.md` (and `rules/index.md` if it is not generated), the EFF-34 row of `docs/standards/playbook-authoring/efficiency.md`, `tools/playbooks/feature-development-skill.test.mjs`.

1. **Edit points:** map item 1 becomes one line per change: `path:symbol:lines@sha12 — what changes — model to copy — test`. The mapper already reads those files, so the line costs it little.
2. **Start from the ticket:** Read step 3 keeps the ticket's `Where in the code` and `Test data` sections in `intake.md`. When the ticket carries a `product-ticket` stamp, the map verifies those pointers at `origin/<pr_base>`, and they replace only item 1's search. Items 3 (callers and consumers) and 4 (contracts) run as before.
3. **Data and login per acceptance item at plan time:** map item 7 names, per item, the record or seed and the identity it needs; one it cannot name is an open question on the plan sheet, asked at G1.9, never discovered in Tests.
4. **Build in one balanced-tier executor** from `build-brief.md` (at most 5 paths: it points to `work/impact-map.txt`). It reads the edit points by range and searches only when a pointer does not hold.
   - The main thread keeps what a subagent cannot do, as bug-resolution does: the worktree, `.worktreeinclude`, the setup step and `repos.<key>`; the base tree; the ledger. The subagent writes `side_effect` and step lines to `subagents/build-lines.txt`, which the main thread appends, and returns a question as a gap.
   - It is continued, never replaced, for the review fixes, a change asked at Validate, and a fix in Tests §4 (EFF-22, EFF-34).
   - The worktree is cut at the map's SHA, or the pointers are checked again when `origin/<pr_base>` moved since the map.
5. **The rule:** [R-AGT-01] gains feature-development's build, approved with this plan. The map's tier is stated as the deep tier (see Coordination).

### Slice 3a: the investigation's stall stop (G4)

Files: `playbooks/bug-resolution/references/phases/p1-reproduce.md`, one bullet (Coordination: plan 056 builds on it).

When the investigation subagent's first report starts with `ceiling` and G1 is not red, the main thread goes to step 11 (G-REPRO) with what was tried and the cheapest next check, instead of dispatching a second investigator under contract §4b. It applies before a red G1 only; diagnosis after a red G1 keeps its hand-overs. The G-REPRO options are not changed.

### Slice 5: the pilot's grader (every goal)

Files: `changes/057-plan-to-execution-speed/measure/`, a Node script with no dependencies and its test. It takes the Vault tickets folder and the transcripts folder as arguments and names no project, path or ticket. Per run it prints active minutes per phase, e2e runner commands, Build's reads before the first edit that the map did not name, owner questions after the plan, second investigators before a red G1, review rounds and findings, and the share of acceptance items `confirmed`. It runs once now over the 19 baseline runs, and again on the pilot runs.

### Slice 3b: reproduction on the balanced tier (designed, not shipped)

Splitting the investigation into a balanced-tier reproduction loop and a deep-tier diagnosis is the one change here that can cost quality, so the owner chose an offline evaluation before it ships. Bug cases exist on the `shelf-app` fixture, and replay cases in the project's Vault. This loop writes [slice-3b-eval.md](slice-3b-eval.md): the cases, the arms, three trials each, and the cost. The owner decides whether to run it.

### Slice 4: a ticket that saves the consumer's data hunt (G1, G4)

Files: `playbooks/product-ticket/references/ticket-schema.md` §1 item 13, `references/recon.md`, `references/quality-gate.md`, the templates in `assets/`.

`Test data` holds, per acceptance item, how the record is created or where the repository seeds it (a seed file, a fixture, a factory, the endpoint that creates it), and the route and role that reach the screen, each verified in the code at the stamp like a pointer. A record that exists only in an environment is named only when the request gives it. The Recon budget grows by at most 2 reads. Slice 2 carries the section into the map and the plan.

## Order and loop

Wave 1: slices 1 and 2, one executor each in its own worktree (at most 2 at once, [R-AGT-01]). Wave 2: slices 3a and 4 together in one executor, and slice 5 in another; then the evaluation design of 3b. Then one review over the combined diff ([R-REV-01]; Markdown rule text, so one round plus the recheck of its Critical and High fixes), the tests of `tools/playbooks/`, and the commits to `main` by explicit path and hunk. A progress report at each wave end ([R-PROG-01]). The owner asked for the loop to run to the end, so a wave end reports and goes on; a blocker still stops and asks ([R-ASK-01]).

Estimate: slice 1 90 minutes, slice 2 120, slice 3a 20, slice 4 30, slice 5 60, the 3b design 20, review and integration 40. About 380 minutes of work, about 3 hours of wall time with two executors in parallel.

## Out of scope

- The bug-resolution hand-off from go-ahead to fix (P3, P4): measured cheap.
- Run records, ticket intake and acceptance-criteria fidelity: plan 056.
- Gates and hyper mode.
- `tools/cockpit/prices.mjs` has no price for the balanced-tier model the runs used from 2026-11-13, so cockpit costs for those runs are understated: reported, not fixed here ([R-SCOPE-03]).

## Done when

1. Slices 1, 2, 3a, 4 and 5 are on `main`, the grader's baseline numbers are written in this plan's log,, each with its playbook text test green, and `node --test tools/playbooks/` passes.
2. The review over the combined diff has no Critical or High finding left open.
3. `slice-3b-eval.md` names the cases, arms, trials and cost of the 3b evaluation.
4. Every file a slice touches stays within about 10 % of its size before the slice, or the slice says what it took room from.

## Coordination

- **Plan 056** (session `engineering-os-59`) owns ticket intake, reproduction and acceptance-criteria fidelity and the records. This plan owns feature-development's Map and Build and the e2e harness. Neither edits `run-contract.md`, `investigate-brief.md` or `fix-brief.md` without messaging the other first; slices 1 and 3a are told to the other session before they start.
- **Five files carry uncommitted model-ID changes** that belong to no live session: `agents/eos-executor.md`, `agents/eos-reviewer.md`, `p1-reproduce.md`, `p4-fix.md`, `feature-development/SKILL.md`. The slices work in worktrees cut from `main` and never stage those lines; the owner commits or drops them. One of them sets the map's deep tier in the same Map paragraph slice 2 rewrites. Slice 2 states the deep tier itself, in the form `main` uses, and at integration the paragraph is reconciled by hand so the uncommitted line stays the owner's.

## Log

- 2026-11-18: written from the measurement and research of the same session; owner's go-ahead quoted above.
- 2026-11-18: baseline by the slice 5 grader over the 19 runs, with `--assume-price claude-sonnet-4-6=3,15,0.3` (probable where marked):

  | | bug-resolution (13) | feature-development (6) |
  |---|---|---|
  | active min, owner wait | 54, 10 | 101, 16 |
  | cost, assumed prices | $17.04 (probable) | $21.04 |
  | Tests phase active min | — | 55 |
  | e2e runner commands in the verification window, without the final pass | 0 (probable: the window opens at the P6 ledger marker, which may land late, so this undercounts and makes a bug pilot look better than it is) | 14.5; worst run 64 |
  | Build reads before the first edit the map did not name | — | 2 files, 3 calls (probable) |
  | owner questions after the plan passed | 1 of 11 runs | 3 of 6 runs |
  | second investigator before a red G1, without the owner's answer | 0 of 13 | — |
  | review rounds; Critical or High per run | 1; 0 | 2; 0 |
  | AC rows confirmed, median share | 75 % | 100 % |

  The pilot runs the same grader with the same `--assume-price` and `--since` the day the slices land: `node changes/057-plan-to-execution-speed/measure/grade.mjs --tickets <Vault>/projects/<id>/tickets --transcripts ~/.claude/projects --since <date> --assume-price claude-sonnet-4-6=3,15,0.3`.
- 2026-11-18: slice 1's replay (EFF-29), counted from the first AC verification: the worst bug run made 14 runner commands against a budget of 6; the worst feature run made 62 against 24; 45 commands past the budget in the two runs (probable). No command failed on a login or a server; one login and one server save 84 repeated logins and 15 restarts, which is time, not commands. Most failures were discovery and spec failures.
- 2026-11-18, after landing: at the owner's request ("Limpe caps que não fazem sentido mas sigam com as boas práticas"), the run budget of slice 1 is removed. The 4 plus 2 per flow had no data behind it, and the replay showed it would only turn the worst loops into owner stops: they were discovery and selector failures, not harness ones. One login and one server stay. The per-spec limits already in `tests.md` §2 hold the loop. G1 and G2 are now measured by phase against comparable runs. Slice 3b waits for plan 056, which changes reproduction. The eval the owner asked for is proposed on the feature case only, the one where a 057 change can show on the fixture (Build on the balanced tier). It waits for a harness credential.
- 2026-11-18: review over the combined diff, review: 1/5. 13 findings on the slices (3 High) and 10 on the grader (3 High), all fixed and rechecked; 3 Low left on the grader, 2 of them fixed, the third checked harmless. No Critical or High open.
- 2026-11-18: design review (one reviewer, 13 findings: 1 Critical, 6 High). All taken: R-AGT-01 is amended in slice 2; slice 1 keeps only what the text lacks and writes it once in ac-verify; data and login move to plan time; verified pointers replace only item 1's search; the Build hand-off owners are named; the stall stop is tied to the first `ceiling` report; each goal belongs to one slice; slice 5 adds the grader.

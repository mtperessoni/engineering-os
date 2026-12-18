# Plan 104: no reruns, no ceremony left in any skill

**Status:** implemented 2026-12-18 (S1 to S6 and one review round, see the log). Approved by the owner the same day. Draft from a three-auditor read-only audit, then reviewed by one Opus 5.5 high reader (2026-12-18, every item checked at file:line, HEAD e47acec0); this text applies that review. Size L. Built on plans 099 to 103 and `docs/standards/playbook-authoring/efficiency.md` EFF-29, EFF-36, EFF-37, EFF-40 to EFF-49.

## Request

The owner, 2026-12-18: scan every skill for processes in the line of `verify.mjs` (the same file or check run several times, making a skill costlier than the plain model), map what else still needs improving in the line of EFF-41 to EFF-49, review the plan with Opus 5.5 high, and start a new session to implement it.

## Diagnosis

Fixture A/B (plan 100's bug, 2026-12-18, two trials per arm, all 7 of 7): the playbook at c7c9bda0 takes 2.5 min / 19.5 calls / 81k tokens, the plain model 1.5 min / 13.5 calls / 57k; `compare.mjs`: outcome and gain met, parity not (confirmed). No field run exists on the current playbooks, so costs are from code and text (probable) unless marked confirmed. `audit.md` beside this plan is the auditors' raw list; its numbers differ from this plan's, and this plan is the reviewed one.

### Kept after the review (item: what, where; cost)

1. **product build: a rerun on a format mismatch.** `product/references/build.md:22`: the orchestrator reruns a task's acceptance command when one header line of the executor's output file differs (a format refusal, EFF-37). The rerun after a merge (T-B3) and the final run (§2 proof) are needed and stay (confirmed).
2. **e2e-kit check gates on old errors.** kit-template `package.json:16` (`tsc --noEmit` over the whole kit, `specs/tickets` included) and `scripts/check-kit.mjs:105-117` (fails ticket specs on `.nth(`, `networkidle`, `aria-ref`, identities); used before and after a harvest, after migration, at retro (`modes.md:32`, `retro.md:72-73`, `SKILL.md:24`). Confirmed (Vault kit harvest-log 2026-12-09): red on 11 errors in ticket specs the change did not touch, 6 of them check-kit rules: the `verify.mjs` pattern of failing on base errors.
3. **Install per tree move.** `_shared/workspace.md:10,16`: Prepare (install by default) again after each move; detach to the base then switch to the branch at the same base installs twice for one lockfile (probable, minutes a run).
4. **Base results not reused across sources.** `workspace.md:41-42` reuses the reproduction tree and recorded base results, but not a CI result at the same base SHA (probable).
5. **Watch after a push polls project-wide.** `_shared/watch.md:5-13`: a background poll every 5 min up to 30 min, each a project-wide `pr-sync/sync.mjs` (all PRs, all repos, `sync.mjs:435-459`) (confirmed code; the run may close meanwhile).
6. **product-ticket check calls.** `references/quality-gate.md:7-15,32`, `tools/product-ticket/check.mjs:21,280`: 6 to 7 separate calls (no `all`), then the whole list again after the reviewer (confirmed code). `pointers` checks the draft's own paths and stays.
7. **ticket-tester reruns what CI proved.** `ticket-tester/SKILL.md:51,55`: build, lint, types and tests at a subject SHA whose CI already ran them; every row re-proved at the fix HEAD, rows the fix does not reach included (probable).
8. **e2e-kit smoke twice.** `SKILL.md:24,48`, `modes.md:22,42`: a second smoke only to show `login:reused` (confirmed text).
9. **doc-audit checklist re-read** per document scored (`method.md:32-33`) (probable, 5.4 KB each).
10. **run-audit judges.** `run-audit/SKILL.md:27,56`, `method.md:23-24`: "about 5 runs plus every contract fail", no total cap; each judge re-reads the rubric (6.5 KB) and SKILL.md. Earlier audits used 10 and 11 judges (0.74M and 0.9M tokens) before plan 103's cut, so the current cost is unmeasured (probable).
11. **product reviews.** `orchestration.md:58` and `review-brief.md:3` still list a review per wave, which `build.md:24` forbids (EFF-44, confirmed). The foundation review (frozen contracts, `build.md:20`) and the TRD review (already at the 2-round limit) stay.
12. **product build topology.** `build.md:7,19-21`, `orchestration.md:55-59`: a planner and one executor subagent per task, each with its own worktree and install, against `delivery-contract.md` §4 (probable).
13. **pr-review refuter on proved findings.** `pr-review/SKILL.md:26`, `finding-and-refuting.md:51`: a Critical a command already proved still goes to the refuter, whose verdict cannot drop it (§6) (confirmed text).
14. **pr-review read rule.** `finding-and-refuting.md:43`: every non-generated file read whole with callers and tests, whatever the size (confirmed text; the owner's standing preference asks for an eval before trimming review reads, so this is an owner decision).
15. **product-ticket fresh reviewer** when the draft names a cause or a code pointer (`SKILL.md:24`, `quality-gate.md:30-32`); nearly every repo-backed ticket (probable).
16. **feature-development "one executor per repository"** (`SKILL.md:44`), against contract §4 (confirmed text).
17. **Browser MCP on read-only readers.** `agents/eos-executor.md`, `eos-investigator.md`: every dispatch starts the browser server, pr-review's readers included (probable).
18. **housekeeping C1 and C3** (`SKILL.md:59`): transcripts checked entry by entry though C5 (`cleanupPeriodDays`) owns them (probable).
19. **e2e-kit retro clock** (`retro.md:9`): a "~10 min" budget (EFF-45). The retro's worktree stays (the kit is a shared tree).
20. **ledger.mjs field refusals.** `ledger.mjs:70,147-151,184,345-360`: `host_id`, a gate `evidence` field and the evidence `kind` enum refused. Most of December's 35 refusals were before plan 099. Target keys for commit, push and PR feed `outwardCheck` and `has` (`:931-948`) and stay refused; the cockpit reads `evidence_kind: reproduction` (`progress.mjs:263`), so that value stays.
21. **`ledger.mjs new` refuses** on an open run of the same subject (`:1433-1434`); about 29 stale active runs in the Vault send a new run to `resume.md`, whose `:32` reruns a previous run's results by default (against EFF-40).
22. **`close` exits 1** on `validateRun` findings after closing (`ledger.mjs:1525-1559`), and does not do `dod.md` §1 step 5 (records sync).
23. **Tools named without a path:** bare `ledger.mjs new|close|outward` in `delivery-contract.md:45`, `review-contract.md:15,19`, `bug-resolution/SKILL.md:54`, feature-development, ticket-tester, `doc-audit:61`, `pr-review:61`, `run-audit:58`; product and product-ticket name "the run note" with no command; `hyper.md:26` still names `checks.mjs outward` (replaced by `ledger.mjs outward` in plan 103). Up to 3 discovery calls in the 12-18 trials (confirmed, transcripts).
24. **Review-round call rule disagrees:** `delivery-contract.md:45` "a review round is one call" against `review-brief.md:8,16` "rides in the ship batch" (EFF-44, confirmed).
25. **The audits read `dod.md` at close** (`pr-review/SKILL.md:67,69`, `doc-audit/SKILL.md:70`, `run-audit/SKILL.md:66`): validate, a separate report batch and a hand DoD table before `close`, against `review-contract.md` §2 (confirmed text).
26. **Heavy reads:** product about 19 KB before any stage and 75 KB at build (`workspace.md` 15 KB, `run-contract.md` 14 KB for the progress line, `product-docs.md` whole); e2e-kit about 46 KB before G-KIT (`architecture.md` 18 KB re-read each harvest); pr-review about 35 KB (`finding-and-refuting.md` case-only paragraphs read whole); alert-resolution (`SKILL.md:71` → `gates.md` → `sheets.md`, `dod.md`), housekeeping (`:64`) and cron (`:70`) read gate rules with no gate lines (confirmed sizes).
27. **Kit by default.** `workspace.md` §2b: delivery specs go in the Vault kit's `specs/tickets/` by default (a method, against `browser-testing.md` §3 "optional"), which feeds item 2 (confirmed text).
28. **account-guard** parses the 224 KB `.claude.json` on every guarded call though only `mcp__claude_ai_*` needs it (about 10 ms, measured); **log.mjs SessionStart catch-up** re-digests live sessions' transcripts (39 EPERM races logged, confirmed). Low.

### Dropped after the review (and why)

- **Outward pre-check only on resume, side_effect lines batched after the acts:** removes the mechanical check of the owner's answer and of `--hyper`'s limit, and loses idempotency on a crash (`resume.md:48`); reverses plan 103 (R-OUT-01, R-SAFE-01).
- **Deriving step lines at close:** the cockpit's live lanes read them (`tools/cockpit/sources/core.mjs` `phasesOf`); they ride in calls that already happen.
- **Accepting an executor's stated result in product:** breaks product's hard limit (`SKILL.md:37`, "an executor's done is a claim"); only the format-mismatch rerun goes.
- **Base run only for files the diff reaches:** weakens P-REGRESSION (a type or lint error in an untouched file can come from the change).
- **Skipping product-ticket `pointers` at the stamped HEAD:** it checks the draft's own paths; with a narrower fresh reader nothing else would.
- **doc-audit main thread as the non-author check:** contradicts `review-contract.md` §1.2 and §4.
- **Skipping e2e-kit's home check on a reused login:** loosens the tenant check pinned by `e2e-kit-field-gaps.test.mjs:162`.
- **Continuing the same reviewer for a disputed finding:** it is the finding's author. (Continuing it for unfinished checks stays as an option, below.)
- **e2e-kit retro direct commit:** the kit is a shared tree.
- **Dropping approved-files.txt:** doc-audit's boundary and `outward.md:40`, `resume.md:50`, `workspace.md:25,31,32` read it.
- **pr-feedback closing rescan** (it has none) and **alert-resolution's** (it is its Done-when proof); **harvest-log lines** (an input of the scan window and the retro); **start-work hand-over** (the playbook needs the criteria word for word); **product readiness re-checks** (later stages follow owner edits, and product keeps no state to compare).

## Goal

No skill runs a check, a read or a setup twice for the same state, gates on errors its change did not make, or prescribes orchestration, records or reads beyond the outcome, while every boundary, the end proof and the cockpit's inputs stay; the fixture A/B's playbook arm moves toward parity with the plain model.

## Slices (in this order: S1 to S4 edit the same shared files, so they run one after another)

### S1. Records and tool names (items 20 to 25)

- `ledger.mjs`: `host_id` and a gate's `evidence` defaulted; an unknown evidence `kind` normalised to `evidence` with a warning (`reproduction` kept for the cockpit); commit, push and PR target keys keep their refusal, or are canonicalised identically inside `has`.
- `new`: refuse while the open run's session is live; an open run idle past N days or on an older contract is closed `abandoned` with a note and a fresh run starts. `resume.md:32`: a previous run's result stands until a tracked file it reaches changes (EFF-40).
- `close`: findings after the close are warnings, exit 0; `close` does the records sync of `dod.md` §1 step 5, or names it.
- Every playbook and shared file names `node "$EOS_CORE/tools/run-state/ledger.mjs" <subcommand>` in full; `hyper.md:26` fixed; product and product-ticket name the run-note command.
- One rule for the review line (it rides in the next work command or the ship batch), stated in `delivery-contract.md` §4 and pointed to by `review-brief.md`.
- The audits (pr-review, doc-audit, run-audit) close with `ledger.mjs close` only; their `dod.md` read removed once `close` does the sync.

Done when: the refusal tests show the defaulted and normalised forms accepted with a warning, and the outward and duplicate refusal tests unchanged; `new` refuses on a live session and starts fresh on a stale run; `close` exits 0 with warnings and syncs; a grep finds no bare `ledger.mjs` subcommand and no `checks.mjs outward` in `playbooks/`; touched tests pass. Before S1 ships, replay its saving on the 2026-12-18 trial transcripts (EFF-29).

### S2. One result per state (items 1 to 9, 27)

- product: no rerun on a header-line mismatch (the stamped output file is still read).
- e2e-kit: `specs/tickets` out of the gating tsconfig, and `check-kit.mjs` reports, not fails, on ticket specs; the refusal on `specs/regression` stays (move `e2e-kit-field-gaps.test.mjs:135`'s case there, never loosened); one smoke, the login reuse read from the promotion run's report; `verifyHome` runs in the page `ensureState` already opens (kit-template `support/session.ts:27-31`).
- workspace.md: Prepare again only when the lockfile or ignored files differ from the last Prepare; a base result at the same SHA from CI or the reproduction tree is accepted before a new base run; §2b: where the spec lives is the run's choice.
- watch.md: read only this PR through the host file (GitHub and Bitbucket), not a project-wide sync; pr-feedback's watch, which acts on red, stays.
- ticket-tester: green CI at the same SHA stands for build, lint, types and tests; re-prove only rows whose flow the fix diff reaches.
- product-ticket: `check.mjs all` (one call, every result); after fixes, only failed checks rerun.
- doc-audit: the checklist read once.

Done when: a grep finds no "again after each move", "run the list once more", "smoke twice" or "passes twice" active; `check.mjs all` has a test; a test shows an old ticket-spec error does not block the kit check and a regression-spec violation still does; the host-file watch has a test per host; touched tests pass.

### S3. Orchestration is the agent's (items 10 to 19)

- product: build orchestration points to `delivery-contract.md` §4, keeping the parallel-writer limits (disjoint `owns`, frozen contracts) and the foundation review; "review of a wave" removed from `orchestration.md:58` and `review-brief.md:3`.
- feature-development: "one executor per repository" removed, "producer first" kept.
- pr-review: the refuter for findings still probable (owner's yes); the read rule per owner decision 4.
- run-audit: about 5 judges in total, contract fails folded into the sample (owner's yes); one judge per playbook version reading the rubric once (owner's yes, separate).
- product-ticket: the fresh reviewer when the draft states a cause (the `pointers` check covers paths).
- review-brief: the same reviewer continued by message for checks it left unfinished (owner's yes); a disputed finding still goes to another reader.
- Read-only readers dispatched as `eos-reviewer` (no browser MCP).
- housekeeping: C1 and C3 dropped, transcripts left to C5; C2 only for missing folders.
- e2e-kit retro: no minute budget.

Done when: the kept boundaries (a fresh review, the refuter for probable Critical and High, doc-audit's second reader on error findings, the judge rubric, product's foundation review) are pinned by outcome tests; run-audit's default is at most about 5 judges; a grep finds no "one executor per", "review of a wave", "build-wave reviews" or "~10 min" active.

### S4. Reads at contract size (item 26)

- product: `product-docs.md` §4 only; the progress-line format inline; `workspace.md` read by section (new-branch form under its own anchor).
- e2e-kit: `architecture.md` split (layout table on demand, research rationale out of the run path).
- pr-review: case-only paragraphs of `finding-and-refuting.md` behind "when" reads; `review-contract.md` inlines its six boundary lines.
- alert-resolution, housekeeping, cron: the `gates.md` read removed, the outward-action line inlined.

Done when: a reported byte count of each playbook's named start reads (product, e2e-kit, pr-review, alert-resolution, housekeeping, cron) is logged here before and after; sizes are reported targets, never a test assertion.

### S5. Hooks (item 28; owner's yes, R-SAFE-01; may be dropped)

- account-guard reads `.claude.json` only for connector tools; the SessionStart catch-up skips transcripts of live sessions.

Done when: the hook tests pass unchanged; account-guard's measured per-call time does not rise.

### S6. Measure

- The fixture A/B (c7c9bda0, new, plain; two trials each, one at a time), `compare.mjs`, and EFF rows in `efficiency.md` updated with the result. The fixture is bug-resolution with no push or PR: it measures S1 and S2's workspace part; the gains of the other slices stay probable and are said so.

Done when: results.jsonl and the verdict are logged here; every arm 7 of 7; the playbook arm reported against no regression (at or under 2.5 min and 19.5 calls), gain (at or under about 1.9 min) and parity (at or under about 1.7 min and 15.5 calls), each met or not.

## Out of scope (reported, not fixed)

The cockpit (its inputs kept); the guard gaps already reported (`A=1 git reset --hard`, `true & git reset --hard`, account-guard messageFile `$env:X +=`); delivery runs in in-repo projects may never do the records sync (`dod.md` §1 step 5 is read only by the audits); `closer-brief.md:27` reruns checks until exit 0 (low); product-html; field runs.

## Owner decisions

1. run-audit: a total cap of about 5 judges, contract fails folded in. Recommended: yes.
2. run-audit: one judge per playbook version, reading the rubric once. Recommended: yes.
3. pr-review: the refuter only for findings still probable. Recommended: yes.
4. pr-review read rule (every file whole): keep until an eval measures a lighter rule (the "review cost accepted" preference). Recommended: keep, eval later.
5. Continue the same reviewer for checks it left unfinished. Recommended: yes.
6. `ledger.mjs new` auto-abandons stale open runs (idle past N days, N = 7). Recommended: yes.
7. Watch after a push reads only this PR through the host file. Recommended: yes.
8. S5 hook changes (R-SAFE-01). Recommended: yes, low value.

## Estimate

S1 150 min, S2 150, S3 120, S4 90, S5 30, S6 40 (trials one at a time), review rounds 45, rewrites of pinned tests included: about 10 to 11 hours. Split option: 104a = S1, S2 and S6 (measured by the A/B), 104b = S3 to S5.

## Done when

1. Each slice's Done when is met, with its evidence.
2. The tests of the touched folders pass, one file at a time, output to files; no safety assertion loosened (R-TEST-03).
3. One independent review of the combined diff leaves no Critical open and each High fixed or put to the owner (two rounds at most).
4. S6's three bars reported met or not met.

## Log

- 2026-12-18: draft from the three-auditor audit; Opus 5.5 high review: about 25 of 40 items confirmed, 15 wrong or overstated, 10 fixes would have loosened a boundary, the proof, a cockpit input or a pinned test. Applied: items corrected, those fixes dropped, 8 missed findings added, slices reordered, owner decisions and estimate updated.
- 2026-12-18, implementation session: owner decisions 1 yes, 2 yes, 3 yes, 4 keep (no eval now), 5 yes, 6 yes with N = 7 days, 7 yes, 8 yes (S5 included; R-SAFE-01 yes for its two hook changes). Auto mode, slices S1 to S6 in order, a commit on main per slice.
- 2026-12-18, S1 replay (EFF-29) on the two new-arm trials of 2026-12-18 (subagents `aa23fe01`, 21 calls, and `ad709f31`, 18 calls, session c904026f): S1 removes the ledger-tool discovery call of each trial (trial 1 call 6 `find tools -name ledger*.mjs`, trial 2 call 7 `ls`/`find` in `tools/run-state`), about 1 call in 18 to 21, about 5 % (confirmed, transcripts). No refused form field and no failed close occurred in those trials, so the rest of S1 (defaults, stale runs, close exit 0) shows no saving on this fixture; its gain is on field runs (35 December refusals, 29 stale runs), probable. Under EFF-29's ~10 % bar on this fixture: kept because S1 removes refusals and adds no rule. Found, not in scope: both trials spent 2 calls on an `answer` line refused because its verbatim was in no owner turn (an eval trial has no owner turn); that is the owner-word guard, unchanged.
- 2026-12-18, S1 done: `ledger.mjs` defaults `host_id` ("none") and a gate's `evidence` ("none cited"), and drops an unknown evidence kind, each with a warning recorded in refusals.jsonl as `level: warning`; the commit, push and PR target keys stay refused (test). `new` closes an open run idle over 7 days or under an older layout as `abandoned` with a closing line, then starts fresh; a live one still refuses (test). `close` prints validate's findings as warnings, exits 0 and prints the records sync command (`recordsSyncLine`, tested per mode). Every playbook names `node "$EOS_CORE/tools/run-state/ledger.mjs" <subcommand>` in full (grep clean), `hyper.md` names `ledger.mjs outward`, product and product-ticket name `log.mjs note`, the review line has one rule (`delivery-contract.md` §4) pointed to by `review-brief.md`, the audits close with `close` only and no `dod.md` read, `resume.md` §4 reuses a result until a tracked file it reaches changes. Tests: `ledger-lenient` (new, 7), `ledger-close`, `run-ids`, `refusals`, `ledger` and the 39 files of `tools/playbooks/` pass one at a time; the outward and duplicate refusal tests are unchanged.
- 2026-12-18, S2 done: product accepts an executor's acceptance file that shows the command passing at the task commit whatever its header's form (only a missing file, another SHA or a failing exit reruns); the kit's `tsconfig.json` leaves `specs/tickets` out and `check-kit.mjs` prints a ticket spec's rule breaks as `harvest:` lines (exit 0), the refusals pinned on `specs/regression/` (the field-gaps case moved there, not loosened); one smoke, the login reuse read from the promotion run's report; `ensureState(browser, name, check)` runs `verifyHome` in the page it already opens, on a reused login too (both setups); `workspace.md` Prepares a moved tree only when its lockfile or ignored files changed, accepts a base result at the same SHA from CI or the reproduction tree, and leaves where a spec lives to the run; `watch.md` reads only this PR through `tools/pr-sync/watch.mjs` (new, GitHub and Bitbucket, tested per host); ticket-tester takes green CI at the same SHA and re-proves at the fix HEAD only the rows its diff reaches; product-ticket runs `check.mjs all` (new, `--only` reruns the failed checks, tested); doc-audit reads the checklist once. Greps clean ("again after each move", "run the list once more", "smoke twice", "passes twice"). Tests: `watch`, `check` (new), `e2e-kit-field-gaps` (2 new cases), every file of `tools/playbooks/`, `tools/pr-sync/`, `tools/product-ticket/`, `tools/doc-audit/check`, `tools/artifacts/sync` pass one at a time. Not run: the kit template's own `tsc` (no `node_modules` in the template; probable).
- 2026-12-18, S3 done: product's build points to `delivery-contract.md` §4 (inline or dispatched, the planner optional), keeping disjoint `owns` and a worktree per parallel writer, the foundation reviewed and frozen first, and the one fresh review of the combined diff; "review of a wave" is gone from `orchestration.md` and `review-brief.md` (and its INDEX line). feature-development keeps "producer first" without "one executor per repository". pr-review's refuter takes every Critical and High still `probable` (decision 3); a cut refuter or reviewer is continued by message for what it left (decision 5), a disputed finding still goes to another reader. run-audit judges about 5 runs in total with the contract fails folded in (decision 1), one judge per playbook version reading the rubric once (decision 2). product-ticket's fresh reader runs when the draft states a cause. housekeeping drops C1 and C3 (left to C5), C2 only for folders whose working directory is gone. The e2e-kit retro has no minute budget. Pinned: `review-contract.test.mjs` keeps the refuter, the second reader, the judges and blind labels, and adds the probable-only refuter, the rubric read, the fresh delivery review and product's foundation review. Greps clean ("one executor per", "review of a wave", "build-wave reviews", "~10 min"). Not done: pr-review's parallel readers stay `eos-investigator`, because `assets/reader-brief.md` has them write their records and may make a worktree, which `eos-reviewer` (Read, Grep, Glob, Bash; read-only shell) cannot; the read-only dispatches (refuter, second reader, judges) were already `eos-reviewer`. Making the reader return lines instead of files is a brief change left for a later plan.
- 2026-12-18, S4 done. Bytes of each playbook's named reads, `e47acec0` against this commit (`sectionOf` of `tools/playbooks/phase.mjs` for a section read; confirmed, computed):

  | Reads | Before | After | Cut |
  |---|---|---|---|
  | product, taking the stage (SKILL, start, product-docs §5 and §6, run-contract for the progress line) | 26.4 KB | 12.7 KB | 52 % |
  | product, changing a document (product-docs whole, now §4) | 8.1 KB | 1.2 KB | 85 % |
  | product, build stage (build, orchestration, workspace, product-docs, review-brief) | 44.8 KB | 31.0 KB | 31 % |
  | e2e-kit, before G-KIT and scaffold (architecture whole, now §1; §2 to §9 when their part is written) | 44.6 KB | 28.3 KB | 37 % |
  | pr-review, start (finding-and-refuting §1 to §3, review-contract with its six boundary lines, no delivery-contract §1) | 25.0 KB | 21.0 KB | 16 % |
  | alert-resolution, start (no gates.md) | 9.1 KB | 6.5 KB | 28 % |
  | housekeeping, start (no gates.md) | 13.4 KB | 10.7 KB | 20 % |
  | cron, start (no gates.md) | 8.4 KB | 5.8 KB | 30 % |

  `start-load.mjs` words, start plus triggered: pr-review 5,708 to 4,943, doc-audit 3,237 to 3,062, run-audit 3,064 to 2,899, alert-resolution 1,535 to 1,093, housekeeping 2,189 to 1,726, cron 1,415 to 974; product 1,997 to 2,050 and e2e-kit 3,472 to 3,530 (their SKILL.md names the sections; the saving is at stage entry, above). `architecture.md` was read by section rather than split, because four kit tests pin its content in one file. The alert-resolution row of plan 086's `load.md` is marked superseded with the new figure. Sizes are reported targets, never a test assertion.
- 2026-12-18, S5 done (owner's R-SAFE-01 yes for these two changes). `account-guard.mjs` takes the login as a reader called only for a `mcp__claude_ai_*` tool, so no other call parses `.claude.json`; per call, alternating, median of 25 on this machine: a Bash call 63.0 ms at `e47acec0` against 58.3 ms now, a connector call 98.0 against 97.3 ms (confirmed, measured; the time does not rise). `log.mjs catchup` skips the transcripts of live sessions (the session registry, `prune.mjs liveSessions`, now exported), which their SessionEnd digests. The existing hook tests pass unchanged; added: the lazy login read (`account-guard.test.mjs`) and the live skip (`log.test.mjs`). Every file of `tools/hooks/` and `tools/run-log/` passes one at a time.
- 2026-12-18 review round 1 (eos-reviewer, combined diff S1-S5): 0 Critical, 0 High, 7 Medium, 5 Low, all fixed: watch.mjs refuses a pr_api base off api.bitbucket.org (test) and notes a missing --me on Bitbucket; G3.1 refuter outcome for a still-probable Critical or High; run-audit one judge per playbook version; review-contract boundaries 6 and 7 complete again; product-ticket reruns `all` after an edit; e2e-kit second smoke when nothing is promoted; build.md reruns on another command; dod.md handles close's warnings; ledger new leaves a signed run alone in-repo with no actor; session.ts reuse check pinned (test); check.mjs refuses mentions and sections in --only and turns a usage error inside `all` into that check's FAIL (test). No Critical or High, so no round 2. Touched tests and a sweep of tools/playbooks, pr-sync, product-ticket, hooks, run-log and doc-audit tests pass, one file at a time.
- 2026-12-18 S6 (fixture A/B, C:/Projects/eos-ab4, one trial at a time, subagents, nothing written to eos-vault): `measure/results.jsonl`, `measure/compare.txt`. Every trial 7 of 7 (confirmed, `grade.mjs`).
  | Arm | Trial 1 | Trial 2 | Median time | Median calls | Median tokens |
  |---|---|---|---|---|---|
  | c7c9bda0 (base, rerun today) | 2.8 min, 23 calls, 87k | 2.6 min, 20, 85k | 2.7 min | 21.5 | 86k |
  | bccaac93 (plan 104) | 2.4 min, 19, 83k | 2.9 min, 19, 88k | 2.6 min | 19 | 85k |
  | no skill | 1.3 min, 11, 56k | 1.3 min, 9, 57k | 1.3 min | 10 | 57k |
  `compare.mjs` (plain trials on the new arm): outcome met, parity not, gain not: not met. Bars: no regression (at or under 2.5 min and 19.5 calls) half met: 19 calls met, 2.6 min not (the base itself took 2.7 min today against 2.5 yesterday, so against the same day it is 3 % faster with 2.5 fewer calls: no regression, probable at n 2); gain (about 1.9 min) not met; parity (about 1.7 min and 15.5 calls) not met. This bug reaches only S1 and S2's workspace part; the old arm's trial 2 still paid the go-ahead `answer` refusal noted under S1. The gains of S2's watch and ticket check, S3, S4 and S5 are not measured by this fixture and stay probable.
- 2026-12-18 after S6, while updating the team repositories: `install.mjs update` refused to build the pack (`tools/run-log/log.mjs imports ../housekeeping/prune.mjs`, an excluded folder): S5's import broke the team install, and the slice's test sweep had left out tools/plugin and tools/install (confirmed, the update's output). Fixed by moving `liveSessions` to `tools/lib/sessions.mjs` (shipped; prune.mjs re-exports it); tools/plugin, install, init, housekeeping, run-log, lib and doc-audit tests pass one file at a time.

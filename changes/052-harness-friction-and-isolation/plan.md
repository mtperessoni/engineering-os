# Plan 052: less harness friction, isolated runs, honest instruments

Status: building. Owner's yes on 2026-11-15: "Deixa mais relaxado e implemente as correções que conversamos. Commit tudo." Read as the lighter option of each decision, warn rather than block: D1 A (the prefix is guidance, the hook stays as the net), D2 A, D3 B as a warning printed by `append` (no refusal), D4 C for now (the capture pilot, slice 5, waits for the next audit as D7 said), D5 A, D6 A, D7 as written. Slices 1, 2, 3, 4 and 6 are built in this session, one commit each, and one review runs over their combined diff ([R-REV-01]); slice 7 is the owner's. Owner's request: 2026-11-15, after the from-scratch audit of the week ("Em cima de tudo isso, faça um plano"), keeping the token proxy ("A gente usa o RTK para economizar token. Como que a gente consegue continuar usando ele?") and covering the API and tool errors of the week. Size L: seven slices, each stopped and reported at its end ([R-DEL-02]). The owner's review of this plan is the design review ([R-DEL-05]).

Source: the audit of 2026-11-15, kept outside Core in this repository's Vault folder (`tickets/plan-052/audit-2026-11-15/`: the report `audit-2026-11-15.md`, the code pass over the audited project's 30 delivery runs, five independent judges on rubric v2, one read of all 206 sessions of the week and their subagents, an external practice brief, and two error counts over 914 transcripts). Numbers below are that audit's: **confirmed** = counted, **probable** = a judge's reading or an estimate. This file names no project, ticket or client.

## Why

The work inside the runs is good: of 30 runs judged, the outcome criterion failed once, sheet quality never, smallest change once, and no scope or outward breach was seen (probable). What fails is around the work:

1. **Harness friction** (confirmed, all sessions of the week, 60,821 tool calls, 2,495 tool errors):
   - **The token proxy's input rewrite blocks the auto-mode classifier.** `rtk hook claude` rewrites a Bash call (`git status` → `rtk git status`); the classifier then gives no verdict and the call must be sent again. 498 tool errors (352 Bash, the rest parallel calls voided with them), in 55 main sessions and more in subagents. It also causes one skill error and one agent error, and inflates the digest's `denied` flag. The hook prints nothing when the command already starts with `rtk` (tested), so a call the model prefixes itself is never blocked. The proxy is worth keeping: it reports 44.8M output tokens kept out of context this week, each of them re-read on every later turn (its own "saved" count overstates, since the harness cuts long outputs anyway).
   - **Edit before Read: 755 errors, the most common tool error.** 680 of them are on files the agent read only through the shell. 677 are in the second project's plan subagents.
   - **The Skill tool refuses bug-resolution and feature-development** (`disable-model-invocation`) when start-work hands over: 10 errors, and the owner retypes the command.
   - **Hooks block before their rule is taught.** The second project's guard hook blocks 249 calls (heredoc, `sed -i`). The resource gate blocks 82, one of them a false positive on the word for the test runner inside a heredoc's text.
   - **Auto-compaction mid-task:** 66 compactions in 54 sessions, every one automatic at about 367k.
2. **API errors are quota, not outages** (confirmed): 23 errors, all "5-hour limit", on four occasions (2026-11-09 once, 2026-11-13 three times). Each one stopped every project's sessions at once. On 2026-11-13 the second project's plan subagents, some at 200 to 722 calls and up to 952k context, drained the window, and a delivery run in the audited project stopped mid-review. No rate-limit, overload or server error was seen.
3. **Runs share one environment** (probable, 8 runs). This is the largest cause of wasted minutes and of two wrong `confirmed` claims:
   - another run removed a run's base tree;
   - a forced worktree removal through a junction emptied the main checkout's dependencies;
   - one session held a port another run needed;
   - two sessions drove one subject at once;
   - the monorepo tool's workspace-root variable was inherited from the main checkout, so tests and dev servers served the wrong tree (about 100 minutes in one run).
4. **The ending** (probable). The owner corrected or pushed back in 17 of the 27 runs with an owner turn:
   - proofs the owner does not accept (a unit stand-in for an e2e, checks that do not separate the cases, partial ACs marked met);
   - an ambiguous answer or a product rule taken as a decision (7 runs);
   - the agent ending its turn while a background task runs;
   - hyper stopping on a trivial recorded deviation in one run, and pushing with an AC only partly met in another.
5. **The instruments are noisy** (confirmed):
   - The code pass charges a session shared by two runs in full to each.
   - It fails R-EVID-01 on every feature-development run, partly over a label format that playbook never asked for.
   - It passes R-ART-01 where evidence files are gone.
   - 13 digests are filed under the wrong subject.
   - `denied` counts classifier no-verdicts.
6. **The record is written by the model.** Current practice captures tool results, test outcomes, side effects and waits in the harness, and the model writes only decisions and claims. Here the model writes the whole ledger, the root of both the records' cost (plan 051: about 20 % of a run in ledger calls) and of `confirmed` claims their evidence does not show. Core has no `PostToolUse` or `Stop` hook and OpenTelemetry is off (confirmed).
7. **Plan 051 is not measured yet:** no delivery run started after it landed. This plan touches the same files only after that measurement (D7).

## Decisions

Each waits for the owner. The recommended option is what the slices assume.

- **D1. The token proxy (keep it).**
  - A) The model writes the `rtk` prefix itself, and the hook stays as a safety net that only catches a missed prefix. One line in R-TOOL-01's place in the bootstrap names the rewritten commands, as `rtk hook check` lists them. Recommended: the savings stay and the blocked calls drop to the misses.
  - B) A wrapper hook skips the rewrite while the session is in auto mode. No blocks, but no savings in auto mode either.
  - C) Leave as is.
- **D2. Resource gate** (a safety net, [R-SAFE-01]).
  - A) It matches the command words only, never a heredoc's body or a quoted text (recommended).
  - B) Leave as is.
- **D3. One run, one session.**
  - A) `ledger.mjs append` refuses a line from a second session while another session wrote to the run in the last 30 minutes, unless the line carries `takeover: true` (recommended).
  - B) A cockpit alert only.
- **D4. Harness-captured records** (pilot on bug-resolution).
  - A) A `PostToolUse` hook appends the side effects (push, PR, tracker or PR comment), the background processes and the check results (command, exit code, counts, `tool_use_id`) to the active run's ledger. The contract's text that asks the model to write those lines goes. A `confirmed` claim on a check must cite a captured result (recommended).
  - B) A, plus Claude Code's OpenTelemetry export to a local file.
  - C) No pilot.
- **D5. Hyper's push.**
  - A) Pushes only when every AC row is `passed`. A recorded deviation of a low-risk kind (a read or record taken out of order) no longer blocks it (recommended).
  - B) Leave as is.
- **D6. Quota.**
  - A) The cockpit shows the rolling 5-hour burn per project from the digests and raises an alert at 80 % of the last window that hit the limit. The second project's plan executors hand over at about 60 calls or 200k context, set in a session opened there (recommended).
  - B) A, plus a cap on parallel heavy sessions.
  - C) None.
- **D7. Order:** 1, 2, 3, 4, 6, then 5 after the next run audit has measured plan 051; slice 7 runs whenever the owner has 15 minutes (recommended).

## Slices

1. **Harness hygiene** (Core rules, `tools/hooks/`, start-work; user hooks on the owner's yes). Estimate 60 minutes.
   - D1 A: the prefix line, and the bootstrap byte budget checked.
   - D2 A in the user-level resource gate, with a red test on a heredoc that only names the runner.
   - start-work prints `/<playbook> <request>` and stops whenever the installed skill disables model invocation, read from its frontmatter, not from a list.
   - The executor agent definition says "Read with the Read tool before Edit or Write".

   Graders: unit tests red first; a count of no-verdict, Skill refusals and edit-before-read in the first 20 sessions after.
2. **Instruments that tell the truth** (`tools/eval/collect.mjs`, `tools/run-log/log.mjs`, `tools/run-state/checks.mjs`, housekeeping). Estimate 90 minutes.
   - The cost of a session shared by runs is split by their ledger windows.
   - The digest subject is the plan or ticket committed, before the most cited.
   - `denied` excludes classifier no-verdicts.
   - New digest counters: `noverdict`, `edit_before_read`, `quota_hit`, `compaction_mid_task`.
   - R-ARTIFACT-style check: evidence files a transcript names must exist.
   - The label check accepts each playbook's own label form at the run's commit.
   - Housekeeping never prunes a run no audit has read.

   Graders: unit tests red first; a replay on this week's 30 runs that shows the shared session counted once and the feature-development R-EVID-01 fails only where the judges found a real breach (2 of 5).
3. **One run, one environment** (`shared/workspace.md`, `tools/run-state/ledger.mjs`, the project bindings in the Vault). Estimate 120 minutes.
   - A binding lists the environment variables a worktree run sets to its own path (the project's workspace-root variable is project data, never in Core).
   - Each run gets its own port range and its own base tree path, under the run's name.
   - Worktree removal goes through a junction-safe tool that refuses to follow a link out of the tree.
   - D3 A's run lock.

   Graders: unit tests red first; a replay that two sessions appending to one run are refused; the next audit counts collisions (now 8 runs, target 0).
4. **The ending** (`shared/final-message.md`, `shared/sheets.md`, `shared/hyper.md`, bug-resolution and feature-development final phases). Estimate 90 minutes.
   - The final message and the ship sheet lead with one AC table: each row `passed`, `failed` or `untested`, the command that proves it, and its evidence ID.
   - D5 A.
   - An answer that names no option is asked again with the recommended option shown, outside hyper.
   - A turn never ends while a background task this run started is running and no question is pending: the contract's existing sentence moves into a `Stop` hook check in slice 5, so the text here only points to it.
   - The slice removes at least as much playbook text as it adds.

   Graders: contract checks on the AC table and on hyper's push predicate, red first; the next audit's J8 count.
5. **Harness-captured records, pilot** (D4 A: `tools/hooks/`, `tools/run-state/ledger.mjs`, the run contract §4 and §4b). Estimate 150 minutes; after the next audit.
   - The hook finds the active run of its session from `state.yaml`, appends `side_effect`, `process` and a new `capture` kind, and never blocks a tool call.
   - `checks.mjs` downgrades a check claim with no capture to `probable`.
   - The contract loses the paragraphs that ask the model to write those lines.
   - A `Stop` hook refuses a stop while the run's captured background process runs and no gate is waiting.

   Graders: unit tests red first; a replay on three past bug transcripts (the hook's output against their hand-written lines); after three field runs, ledger calls per run and J3 against the audit's numbers.
6. **Quota visible** (D6 A: `tools/cockpit/`, digests). Estimate 45 minutes.
   - A rolling 5-hour burn tile per project, inside the existing cockpit screen, not a new page.
   - An alert at 80 % of the last limit window.
   - The second project's executor handoff is a line in this plan's log for a session opened there ([R-PROJ-01]), not a Core change.

   Graders: unit tests red first; a replay on 2026-11-13 that raises the alert before 16:46.
7. **Calibrate the judges** (owner, no Core file). 15 minutes. The owner labels about 10 verdicts of this week's audit; `tools/eval/calibrate.mjs` prints TPR and TNR per criterion; the next audit's sheet shows them.

Out of scope:
- the account map (another session is changing R-ACCT-01 and account-guard now; the owner's call);
- the second project's own guard hook and plan executors (a session opened there);
- the start context (plan 051 measured it as mostly harness);
- closing the open runs and the inbox triage (plan 051 slice 6);
- any push beyond Core's private remote.

## Done when

Per slice:

1. Its tests or cases are recorded red before the change, then green. The touched tools' suites are green against their baseline; the contract's byte ceiling holds.
2. One review over the slice's diff, with no Critical or High left open ([R-REV-01]).
3. The plan removes at least as much playbook and contract text as it adds. Plan 051 missed this target, so each slice reports its net bytes.

For the plan, counted by the next run audit over at least 8 new runs and a harness scan of the same weeks:

4. These targets (now → target):

   | Measure | Now | Target |
   |---|---|---|
   | Classifier no-verdicts from the input rewrite | 498 tool errors a week | 20 at most |
   | Skill refusals at handover | 10 | 0 |
   | Edit-before-read in Core-dispatched agents | 21 | 0 |
   | Runs with an environment collision | 8 | 0 |
   | Delivery runs stopped by the 5-hour limit | 1 | 0 |
   | Runs whose owner turns hold a correction (J8) | 17 of 27 | at most 1 in 3 |

   The code pass also counts each shared session once. A target missed is reported with its number, and its slice is reopened or reverted.

Total estimate: 570 minutes over seven slices.

## Coordination

- Another session (engineering-os-21) has uncommitted edits to `rules/core.md`, `rules/index.md`, `tools/hooks/account-guard.mjs` and `tools/cockpit/` today. Slice 1 touches `rules/` and slice 6 `tools/cockpit/`: tell it before the first edit, and commit by explicit path.
- Runs in flight read the playbook at their own start; a slice lands between runs, never under one. Core's tools are live for every run once on main, so each check over run records is replayed on real runs first (plan 051's lesson).

## Log

- 2026-11-15: written from the owner's request after the audit of the same day; not committed (the owner has not asked for a commit). Proxy facts checked here: `rtk hook claude` returns nothing for a command already starting with `rtk` and an `updatedInput` otherwise; `rtk gain --daily` reports 44.8M tokens kept out of context from 2026-11-08 to 2026-11-15.
- 2026-11-15, the owner's yes (Status), then the build; baseline at 4f9271f: plan 051's last full suite (2005 tests, 1 known failing timing test in `tools/cockpit/message.test.mjs`).
- Slice 1 (2c619e6), main thread. R-TOOL-01 asks for the `rtk` prefix written by the agent. start-work prints the slash command for every playbook installed with `disable-model-invocation` (all of them today), and stayed under its 1,300-token budget after one rewrite. eos-executor reads before it edits and stays inside its brief's data. Outside Core (user-level, not in git): `~/.claude/hooks/resource-gate.mjs` strips a heredoc's body before matching, with a test red first and then 12/12 green.
- Slice 3, text (b3abd59): every command in a worktree sets the variables of the environment map's "Serving a worktree" section. The audited project's map holds the fact (its workspace-root variable) outside such a section. Moving it under that heading is a one-line edit in that project's Vault map, for a session opened there ([R-PROJ-01]).
- Slice 4 (7776f13): the ACs line of the final message and the ship sheet reads confirmed, failed, and untested or partly met, with a confirmed row proven against what the AC names and never a stand-in. A read or record taken out of order no longer stops a push asked at the go-ahead; a partly met AC does.
- Slices 3 code and 6 (dfad9f3), one executor in its own worktree. `append` prints a warning when another session wrote less than 30 minutes earlier, and never refuses. The cockpit's Now view shows a "Last 5 hours" burn card and raises `ALR-QUOTA` at 80 % of the last window that hit the limit. Tests red first; ledger 74/74; cockpit 986/988, with the known timing test the only failure.
- Slice 2 (08d6b1b), a second executor in its own worktree:
  - the digest splits `noverdict` from `denied`, and adds `edit_before_read`, `quota_hit` and the subject a commit names;
  - the code pass splits the cost of a session shared by overlapping runs;
  - R-EVID-01 is `unknown` when a run kept no evidence line.

  Replay on the audited week: the two shared-session runs went from 15.66 dollars each to 7.83 each, and the 5 feature-development runs from R-EVID-01 `fail` to `unknown`.
- Not built: slice 5, which waits for the next audit (D4 C for now, D7), and slice 7, the owner's. The harness's own worktree isolation for subagents refused to start (a drive-letter case mismatch, the same error seen 3 times in the week), so the executors ran in worktrees made by hand and removed after the merge.
- Full suite at 08d6b1b: 2021 tests, 2015 pass, 1 fail (the baseline's timing test), 1 skipped, 4 todo.
- Review 1/5, independent and read-only, over the five commits: 0 Critical, 2 High, 3 Medium, 3 Low; the warn-only choice held everywhere. Fixed, tests red first:
  - High: the new answers sentence contradicted the rule two items above; it is now one rule, in which a bare yes to a sheet takes the recommended options and an answer to one item that names no option is asked again.
  - High: the quota yardstick took a hit's time from the session's last activity; the digest now records `quota_hit_at`.
  - Medium: each session's tokens are spread over its span, so the yardstick is no longer starved of long sessions.
  - Medium: a commit that names two keys counts the first.
  - Medium: R-EVID-01 stays `fail` for a fact with no label at all.
  - Low: the warning names `takeover: true`.
  - Low: the AC vocabulary stays `confirmed`, to match G4 and hyper.

  Left, Low: a transcript line stamped at exactly another run's last millisecond is split unevenly by the code pass. Touched suites after the fixes: 620/620.
- Review 2/5, the recheck of the fixes: 0 Critical, 1 High, 2 Medium, 1 Low; the review closes here ([R-REV-01]).
  - High (confirmed by its test): the cockpit's contract lacked `quota_hit_at`.
  - Medium: the removed sentence had joined two bullets of `sheets.md` §7.
  - Medium: the quota window's `from` drifted on every rebuild, so it is the earliest start again.
  - Low: R-EVID-01 now quotes the unlabelled line that decides it.

  All fixed. Every suite plan 052 touches: 1,151 of 1,152 pass; the one failure is the baseline's timing test.
- Done-when item 3 is not met: slices 1, 3 and 4 add 1,209 bytes of rule and playbook text net, about 300 tokens; only start-work held its size. Every added sentence answers a counted failure of the week; the next audit weighs them.

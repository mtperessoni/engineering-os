# Run contract

Read at the start of every playbook run. It holds what every run needs from its first call; the other parts keep their section numbers and live in files read when their trigger fires (§9), so "contract §n" means that section wherever it lives. Rules are cited by ID, never restated; a cited rule not in the loaded rules is in `$EOS_CORE/rules/index.md`, "Rules loaded on their trigger". Installed, this folder is `shared/`; in Core, `$EOS_CORE/playbooks/_shared/`.

## Contents

Here: §1 Paths and project resolution · §2 Bindings · §4 Run state · §6 Progress line · §6a (its pointer) · Before the first sheet · §8 Missing information · §9 References read on demand. Elsewhere: §1a, §1b, §2d in `shared/run-setup.md`; §4b, §4e in `shared/run-records.md`; the text of §6a in `shared/run-clock.md`; §2a, §2b, §2c, §3 in `shared/workspace.md`; §4a in `shared/redaction.md`; §4c in `shared/items.md`; §4d in `shared/subagents.md`; §5 in `shared/gates.md`; §5a, §7 in `shared/sheets.md`; §10 in `shared/knowledge.md`.

## 1. Paths and project resolution

- The main thread runs on the skill's `eos-main-tier` ([R-AGT-03]), which the session's launcher sets.
- **The session is the main thread.** It runs the playbook and dispatches the work the playbook hands to subagents (`$EOS_CORE/docs/standards/working-defaults.md` §3); it is never itself a subagent that runs the whole playbook, because there every phase shares one long context on one model. Several subjects: §1a.
- **Resolve the project** first: `node "$EOS_CORE/tools/which-lite.mjs" --cwd <the session's folder> --hint <the first PR URL or ticket key in the owner's prompt> --locate` (no `--hint` when the prompt has neither). It prints `id:`, `vault:` (`<Vault>`; absent in-repo), `scope:` (all work stays inside it, [R-PROJ-01]), `mode:`, the named roots, `repo: <key>` and `checkout.<key>: <path>` (`<main>`). No `checkout.<key>` line: use the folder the resolver ran in when it is the repository's checkout, else that step stops as an `X-INFO` default. `repo: ?` with `candidates:`: take the repository the ticket or PR implies, else the first candidate, under Defaults taken. Exit 1 or 2: stop and tell the owner; never pick a project yourself, because another project's maps give a confident, wrong answer. Core holds no machine path; the resolver reads them from git-ignored `local/` files.
- **Named roots** (folders end in `/`; a project file is named by one of them, never by a Vault path): `<knowledge>` the project's maps, searched by index; `<method>` its `extensions/<playbook>/`, loaded by the work that needs it; `<artifacts>` the run records, `<artifacts>/<subject>/runs/` and `logs/`; `<project_file>` its `project.yaml`. Paths by mode: §1b.
- `<run>` is this run's folder (§4); a bare path (`intake.md`, `sheets/`, `evidence/`, `work/`…) lives there. Before the go-ahead nothing tracked changes in a repository: a reproduction spec is an untracked file of the detached tree (§2b), and a size-L plan is `<run>/work/plan.md`. After it, the approved files may add the promoted reproduction (§2b) and the plan's copy in `plan_dir` (§2c).
- **Facts through the passthrough**: a fact, SHA, count, diff or failure a gate, sheet or report takes from a command is read through `rtk proxy <command>` ([R-TOOL-01]), because a compacted view can misreport it (a merge tip's second parent shown as the base). A red run's reason comes from a reporter that prints each test's name and failing assertion. When the passthrough prints filter warnings, send the output to a file ([R-OPS-02]) and read the fact from it.
- **S0 order**: resolve; the subject's history (bootstrap, History) unless already in context; run state (§4); bindings (§2); intake (redacted per §4a; a ticket read this session is reread only for its status and last update; a ticket done or a PR merged, declined or superseded: read `shared/merged-subject.md`); then the **scope line**, the first progress line (§6) with goal, route, estimate (`shared/estimating.md`) and defaults taken, all of which depend on what intake found. A playbook whose estimate depends on later work (pr-feedback: triage) prints the first progress line here and the scope line after it.

## 2. Bindings

- **Repository key**: the `repos.<key>` whose `remote` matches the PR's repository, or each repository the context map, impact map or attribution names; before either exists, the resolver's `repo:` line. Each key gets a `repos.<key>` entry in `state.yaml`. A binding is one value or a map by repository key; a key the map lacks is a missing binding.
- **Kinds**: `skill: <name>` invoke it (a team skill wins over a generic one); `recipe: "<map>, <section>"` follow that section; `cmd: <command>` run it, output to a file ([R-OPS-02]), and a `cmd` naming another binding runs that binding's value for the same repository; `kind: none` the playbook's own method; `after: <skill>` invoke it once the first is done (it never makes the worktree).
- **Adapter**: a binding with `adapter: <path>` is used only as `<Vault>/` + that path says; it wins over the skill's own text and never removes a gate of the playbook.
- Using a binding after S0 (approved files, plan location, check commands, a check absent at the commit): §2c. **Missing binding**: never a stop before the go-ahead; take the §2d default, list it under Defaults taken, and mark claims that rest on it `probable`.

## 4. Run state

`state.yaml` is the current status, rewritten in place; `ledger.jsonl` is the history, append-only. Markdown is only for what the owner reads (sheets, `report.md`), written by the main thread, never by a subagent, except `report.md` and the draft of `final-message.md`, which the Finish closer writes (`shared/closer-brief.md`).

- **Create**: `node "$EOS_CORE/tools/run-state/ledger.mjs" new <playbook> <subject> --cwd <the session's folder>` makes `<artifacts>/<subject>/runs/<playbook>-<yyyymmdd>-<4 hex>/` and prints `run:` and `previous:`. Subject: the ticket key (its case kept), else a title slug; `pr-<repo>-<n>` for the PR playbooks. It prints `open: <run>` and exits 1 when a run of this subject and playbook is not closed: resume it as `shared/resume.md` says, unless the playbook's own re-entry rule closes it (a PR head that moved).
- **Append** only with `ledger.mjs append`, never by hand, never edited, in the same shell call as the command that finishes the work: `<command> > <out>; node "$EOS_CORE/tools/run-state/ledger.mjs" append <run> --batch - <<'EOF'`, one `<kind> <json>` per line, then `EOF` (or `<kind> @file`). Never inline JSON on a command line: shell quoting breaks it. A gate's lines (its evidence, answers, the gate) go in one `--batch` with `--check <file>` on each sheet or record they cite, or carry those files as `file` blocks (§4b); the gate's own check, the render check and the label check run inside it, so no standalone `checks.mjs` call precedes or follows it. The append validates and prints `label:` lines (fix them by an Edit before printing), `budget:`, `processes:` and `last:`, so nothing reads `ledger.jsonl` or `state.yaml` back. Batching, waiting, notes and subagent lines: §4b; what the append checks and stamps: §4e.
- **The order of the ledger is the order of the run**: each line is appended when its work happens. A line written late carries `late: true` and says in its `result` or `summary` what ran in between. A real departure from the playbook (work skipped, reordered or changed) is a `step` line with `deviation: true` and `id: E-<step>-dev-<n>` (`append` refuses one without it), cited by a sheet or report; a return to earlier work is that step's line with `back: true`.
- **Kinds and required fields** (when each is written: §4e): `step` `step`, `result` (optional: a dispatch, a deviation, a `back`, a loop or a milestone; `next` rides on the last line of each moment, whatever its kind); `gate` `id`, `result` (`pass`, `fail`, `waiting`), `evidence`, `summary`, and `sheet` on a `waiting`; `answer` `sheet`, `item` or `items`, `verbatim` (the owner's words, found in an owner turn, or `append` refuses it); `side_effect` `action`, `target`, `host_id`; `evidence` `id`, `claim`, `status` (`confirmed`, `probable`, `unverified`, `refuted`), `artifact`; `process` `command`, `event`, `pid` or `task_id`; `review` `round`, `critical`, `high`, `medium`, `low`, `result`; `baseline` `repo`, `sha`, `file`, `failing`, `status`; `artifact` `path`. `progress` rides where §6 writes one; a key the run changes (`status`, `route`, `estimate_min`, `stop_at_min`, `slice`) rides as `state: {<key>: <value>}`.
- **SHAs from git** in the same command (`H=$(git rev-parse --short=12 HEAD)`), never typed from memory; a `step`, `gate` or `review` line that names `repo` leaves `sha` out and `append` fills it; a `baseline` line gives the run's base and an `evidence` line its own.
- **Raw output stays out of the run**: a command writes it to `<tmp>/eos/<run>/` (gone at hand-back) and prints its exit code, counts and at most 20 lines of failures; a run file holds only that summary (§4b).
- **Complete and current** ([R-ART-01]): each file a step names is written, with its content, before its ledger line; every file a record cites exists and is not empty; nothing recorded is deleted before the run closes; `state.yaml` matches the ledger; a finding that overturns an earlier conclusion is corrected in the turn found (§4e).
- **Evidence IDs**: `E-<step or gate ID>[-<n>]`; `E-<gate id>` names that gate's line once it exists; an acceptance item's proof uses its `AC-n`, a pr-review finding, question or observation its `F<n>`, `Q<n>` or `A<n>`.
- **Side effects**: before any commit, push, PR, comment, reply, resolve, re-request, description update or upload, `ledger.mjs has <run> --kind side_effect --action <action> --target <target>`: exit 0 done, never repeated; 1 not done; 2 (unreadable ledger) stop until `validate` passes. An action with an unknown result (timeout, non-2xx) is checked by reading the target before any retry. A process that outlives its call gets a `process` line `started` in that same call and `stopped` in the call that stops it ([R-OPS-01]).
- **Validate** alone only after a hand rewrite of `state.yaml` (only `repos` and `handoff`) and before a hand-back: `ledger.mjs validate <run>`. Fix a failure before going on; a wrong line is followed by a correcting line.
- **Redaction** (§4a, `shared/redaction.md`): everything written under `<run>` and every drafted body replaces a secret or a piece of personal data with `<redacted:kind>`, keeps the field name and never records a value; `shared/redaction.md` is read at the first capture of external text, and `append` refuses a credential-shaped value.

## 6. Progress line

`<subject> · <phase or gate> · done <n>/<m> · left <what remains, one line> · ETA <min> (estimate <min>) · spend <tokens | min>` (`$EOS_CORE/docs/standards/working-defaults.md` §1)

- `spend` is tokens when the harness reports usage, else minutes on the run's clock (the `budget:` line every append prints); neither is estimated.
- Carried as `progress` on the line of the scope line, every gate, slice end and phase end. Printed to the owner at the scope line, every human gate, slice end and phase end; a check or evidence gate only writes it. One per message, the latest; a message that carries a Time line (a sheet's, the final message's) prints none.
- **One estimate.** The scope line's estimate is its own `evidence` line (kind `measurement`, id `E-<scope step id>-estimate` or the scope step's own, never both; the minutes and the `shared/estimating.md` row in the claim), so the scope line cites it, never the intake's ID.

## 1a. Several subjects in one request

Read when: the request names more than one subject. The text is `shared/run-setup.md`, section 1a.

## 2d. Missing-binding defaults

Read when: a binding the run needs is missing. The text is `shared/run-setup.md`, section 2d.

## 4e. Run folder and files in detail

Read when: a run's folder, file name or layout is in question, or an append is refused or prints a line §4 does not explain. The text is `shared/run-records.md`, section 4e; its §4b is read when the run starts.

## 6a. Progress line: snapshot, estimate, clock, `stop_at_min`

Read when: a gate is about to wait, or a time line, estimate or `stop_at_min` is to be written. The text is `shared/run-clock.md`.

## Before the first sheet

§7 (owner messages, the full label rule and the label check) is in `shared/sheets.md`: read it before the first sheet, stop, escalation or final message, and before the first human gate. Until then the S0 output (the scope line and the first progress line) already follows it in short: each fact carries its label last, `(confirmed, E-<id>)` or `(probable, E-<id>)`; the defaults taken are listed with the fact each rests on labelled; and the text is in the owner's language ([R-LANG-01]).

## 8. Missing information

Before the go-ahead, a non-blocking gap takes a default (a missing binding takes its §2d default), listed under Defaults taken, and its dependent claims are `probable`; a blocker ([R-ASK-01]) is asked at once, and work that says "stop" still stops. After the go-ahead: `X-INFO` (`shared/exceptions.md`).

## 9. References read on demand

Each opens with "Read when: ..."; read it when that fires, not before.

| File | Read when |
|---|---|
| `shared/run-setup.md` (§1a, §1b, §2d) | the request names several subjects; the resolver printed no root line or a root's path is in question; a binding the run needs is missing |
| `shared/run-records.md` (§4b, §4e) | §4b when the run starts; §4e on a question about the run folder, its name, layout, `actor:`, `state.yaml` keys or an old run name, or an append refused or printing a line §4 does not explain |
| `shared/run-clock.md` (§6a) | before the first gate that waits, and when a time line, an estimate or `stop_at_min` is written |
| `shared/state.yaml` | creating the run (§4) |
| `shared/merged-subject.md` | intake finds the ticket done or the PR merged, declined or superseded |
| `shared/estimating.md` | writing an estimate (scope line, go-ahead or review sheet, `X-SCOPE`) |
| `shared/host-<pr_host>.md` and the project's EP-pr (`<Vault>/` + `pr_api.ep`) | before the run's first PR-host call, reads included |
| `shared/outward.md` | before rendering the first ship, replies or verdict item, or the first PR-host or tracker write |
| `shared/resume.md` | the start finds an open run of this playbook and subject, or a previous run closed `partial` or `abandoned`; the request names a run folder for an evaluation; the subject has a `-r<N>` run |
| `shared/redaction.md` (§4a) | the first capture of external text under `<run>`, or a drafted body that quotes it |
| `shared/exceptions.md` | an exit fires (X-INFO, X-DEP, X-SCOPE, X-REPEAT, X-BUDGET, X-ENV, X-BLOCKED, X-SAFETY), or a loop hits its limit |
| `shared/review-brief.md` | the review of a playbook that cites it |
| `shared/qa.md`, `shared/qa-brief.md`, `shared/qa-judge-brief.md` | the tests dispatch the QA layer (feature-development, bug-resolution, ticket-tester); the QA subagent reads `qa.md`, the main thread fills the two briefs |
| `shared/ac-verify.md` | choosing the proof methods for the go-ahead or a test plan, and the first AC verification (bug-resolution, ticket-tester) |
| `shared/items.md` (§4c) | writing a sheet's items and proofs |
| `shared/subagents.md` (§4d) | the run's first subagent dispatch, a wait on one, or a return cut off (`ceiling`, no closing line) or gone |
| `shared/gates.md` (§5) | evaluating or recording a gate; a playbook with no run folder (alert-resolution, cron, housekeeping, product) reads only this for its gate and outward-action rule |
| `shared/dod.md` | Finish, or an exit that ends the run |
| `shared/final-message.md` | writing a message that hands control back: a sheet's summary, a stop, the final message (§7) |
| `shared/sheets.md` (§5a, §7) | before the first sheet, stop, escalation or final message, and before the first human gate |
| `shared/workspace.md` (§2a, §2b, §2c, §3) | making or reusing a worktree, writing a reproduction or acceptance spec, writing the go-ahead's file list or a size-L plan, running a bound check or starting a baseline |
| `shared/knowledge.md` (§10) | mapping the area (context, impact or change map), and again when a check fails for a reason the run did not expect |

# Run contract

Read at S0 of every playbook, before its step 1. It holds only what every run needs from the start. The other parts of the contract keep their section numbers and live in files read when their trigger fires (§9): §2a, §2b, §2c and §3 in `shared/workspace.md`, §5a and §7 in `shared/sheets.md`, §10 in `shared/knowledge.md`. A run pays only for the parts it reaches; "contract §n" means the section wherever it lives. Rules are cited by ID ([R-...]), never restated. A cited rule not in the loaded rules is in `$EOS_CORE/rules/index.md`, section "Rules loaded on their trigger"; read it when the citing step runs. In the installed skill this folder is `shared/`; in Core it is `$EOS_CORE/playbooks/_shared/`.

## Contents

Here: §1 Paths and project resolution (S0 order, the proxy) · §2 Bindings and their defaults · §4 Run state (ledger kinds, evidence IDs, §4a redaction) · §5 Gates · §6 Progress line (spend, estimate, `stop_at_min`) · Before the first sheet · §8 Missing information · §9 References read on demand.
Elsewhere (§9): §2a worktree recipe, §2b reproduction and acceptance specs, §2c approved files, plan location and checks, §3 Baseline (`shared/workspace.md`) · §5a standing answers and the outward count, §7 Owner messages: choices, Defaults taken, labels and the label check, counts, Outside the project (`shared/sheets.md`) · §10 Knowledge (`shared/knowledge.md`).

## 1. Paths and project resolution

- `$EOS_CORE` is the Core checkout (`$env:EOS_CORE` in PowerShell). Core holds no machine path: the Vault location and the folders to search live in git-ignored `local/` files that the resolver reads.
- **Resolve the project** first:
  `node "$EOS_CORE/tools/which-lite.mjs" --cwd <the session's folder> --hint <the first PR URL or ticket key in the owner's prompt> --locate`
  (no `--hint` when the prompt has neither). It matches the hint, then the folder's git remotes, then the repositories below the folder (a workspace root, a `*-worktrees` folder), and prints the active project only: `id:`; `vault:` (this is `<Vault>`); the `scope:` lines, inside which all work stays ([R-PROJ-01]); `repo: <key>`; and `checkout.<key>: <path>`, the main checkout (`<main>`) of each repository found. When it prints no `checkout.<key>` line (no `roots.yaml`, or no match), a step that needs `<main>` uses the folder the resolver ran in when that folder is the repository's checkout; otherwise that step stops as an `X-INFO` default listed on the sheet. `repo: ?` with `candidates:` is never a stop before the go-ahead: take the repository the ticket or PR implies, else the first candidate, and list it under Defaults taken. Exit 1 (`inbox/unregistered`) or 2 (ambiguous, or an unreadable registry): stop and tell the owner; never pick a project yourself, because a ticket read with another project's maps gives a confident, wrong answer.
- Project files are `<Vault>/projects/<id>/...`: `project.yaml`, the maps (`environment.md`, `conventions.md`), `extensions/<playbook>/`.
- `<run>` is this run's folder (§4); every artifact named by a bare path (`intake.md`, `plan.md`, `evidence/`, `verification/`, `ship/`, `subagents/`, `report.md`, `state.yaml`, `ledger.jsonl`) lives there. Before the go-ahead nothing tracked changes in a repository: a reproduction spec is an ignored or untracked file of the detached tree (§2b), and a size-L plan is `<run>/plan.md` (its location in a repository is the `plan_dir` binding, §2). After it, the approved files may add the promoted reproduction, a feature's acceptance specs (§2b) and the plan's copy in `plan_dir` when that binding is set (§2).
- **Command output through the proxy**: a fact, SHA, count, diff or failure message that a gate, sheet or report takes from a command's output is read through the token proxy's passthrough (`rtk proxy <command>`, [R-TOOL-01]), whose output is the command's own; a compacted view once showed a merge tip's second parent as the base. A red run's reason comes from a reporter that prints each test's name and failing assertion (a list or spec reporter, never a dot or summary reporter). When the passthrough itself prints filter warnings around the output, send the command's output to a file ([R-OPS-02]) and read the fact from that file, never from the console, so no warning line reaches a sheet or a count.
- **S0 order**: resolve; run state (§4: create or resume); bindings (§2); intake (the playbook's own, redacted per §4a), and when it finds the ticket done or the PR merged, declined or superseded, read `shared/merged-subject.md` next; then the **scope line**, the first progress line (§6) with goal, route, estimate (`shared/estimating.md`) and defaults taken. The scope line follows intake because all three depend on what intake found; a playbook whose estimate depends on a later step (pr-feedback: triage) prints the first progress line here and the scope line after that step.

## 2. Bindings

- **Repository key**: the `repos.<key>` whose `remote` matches the PR's repository (PR playbooks), or each repository the context map, impact map or attribution names; before either exists, the resolver's `repo:` line. Each key gets a `repos.<key>` entry in `state.yaml`.
- **Value per repository**: a binding is one value or a map by repository key (`bindings.<name>.<key>`); a key the map lacks is a missing binding.
- **Kinds**: `skill: <name>`: invoke it. `recipe: "<map>, <section>"`: follow that section step by step (`recipe: "shared/run-contract.md, <section>"` names one of this file). `cmd: <command>`: run it, output to a file ([R-OPS-02]); a `cmd` naming another binding runs that binding's value for the same repository. `kind: none`: the playbook's own method. `after: <skill>`: invoke it once the first is done (a registration step; it never makes the worktree). A team skill wins over a generic one.
- **Adapter**: a binding with `adapter: <path>` is used only as `<Vault>/` + that path says (what to pass, which of the skill's approvals, retries and runners to skip, how its verdicts map to `confirmed` or `probable`, when not to use it). It wins over the skill's own text and never removes a gate of the playbook.
- **Using a binding after S0**: the approved files, the plan location, the check commands and a check absent at the commit are §2c, in `shared/workspace.md`.
- **Missing binding**: never a stop before the go-ahead. Take the default, write it under Defaults taken (the owner corrects it there), and mark claims that rest on it `probable`:
  - `tracker`: `kind: none`; the owner pastes the ticket (external claims `probable`); no ticket comment is drafted.
  - `tests`, `test_cmd`, `lint_cmd`, `typecheck_cmd`, `full_suite`: the repository's own entry points, first match: `scripts/gates.sh` targets (`one <path>`, `lint-files <files>`, `lint`, `offline`); the `package.json` scripts (`test`, `lint`, `typecheck` or `type-check`) through the lockfile's package manager; the commands its `AGENTS.md`, `CLAUDE.md` or README names. None: listed as not run.
  - `workspace`: §2a. `repro`: `kind: none`, drafted under `<run>/evidence/repro/` and placed untracked in the detached tree when its runner needs it there (§2b). `e2e`: the repository's own browser suite, found by its runner config (the test folder of a Playwright config, for example); none found means no UI runner is bound (§2b). `design`, `ac_verify`: `kind: none`. `review` lenses: none, core passes only.
  - `plan_dir`: none; the plan stays `<run>/plan.md`. Never create a `changes/` folder in a team repository: the plan location is the team's choice, not the playbook's.
  - `pr`, or `pr_api.ep` for `route: rest`: every PR-host write stops at its sheet as `X-DEP`; reads still run with the host procedure.
  - `pr_base`: the remote's default branch (`git symbolic-ref refs/remotes/origin/HEAD`), marked as a default on every sheet that shows it, because a wrong base is the most expensive mistake of a PR.

## 4. Run state

`state.yaml` is the current status, rewritten in place; `ledger.jsonl` is the history, append-only. Markdown is only for what the owner reads (sheets, `report.md`), written by the session running the playbook, never by a subagent.

- **Folder**: `<Vault>/projects/<id>/tickets/<subject>/runs/<playbook>-r<N>/`, inside the project's folder (plan 011). One folder per subject holds everything recorded about it: `runs/` (one folder per run, whatever the playbook) and `logs/` (the session digests and `notes.yaml` that `tools/run-log` writes). Subject: the ticket key (its case kept), else a title slug; `pr-<repo>-<n>` for the PR playbooks. `N` = 1 + the earlier `<playbook>-r*` folders of that `runs/`. The start date is `started:` in `state.yaml`. **Evaluation override**: when the opening request names the run folder for an evaluation, that folder is `<run>` (its name need not follow this pattern; `state.yaml` still carries `playbook`, `subject` and `run`), and the run writes no Vault file outside it (§10, `shared/dod.md` §4).
- **Re-entry**: look for `<Vault>/projects/<id>/tickets/<subject>/runs/<playbook>-r*/state.yaml` first. Status `active`, `waiting-human`, `waiting-review` (the environment forced a hand-back while a reviewer was running) or `blocked`: read it and its ledger (`side_effect`, `answer`, `gate` lines first) and resume at `next:`, unless the playbook's own re-entry rule closes it (a PR head that moved). Only closed runs (`done`, `partial`, `abandoned`): start the next `N` with `previous:` set. The run state and git win over recollection.
- **Create** `state.yaml` from `shared/state.yaml` (the template lists the keys); `playbook`, `subject`, `run`, `previous`, `started` are written once. Strict YAML subset of `$EOS_CORE/tools/lib/yaml-subset.mjs`. Rewrite it after every step with `next:` and `elapsed_min`; never append history.
- **Ledger**: append only with `node "$EOS_CORE/tools/run-state/ledger.mjs" append <run> <kind> <json | @file>` (awkward JSON goes in a file under `<run>`); never by hand, never edited. The script checks fields, refuses credential-shaped values and adds `ts`. **The order of the ledger is the order of the run**: each line is appended when its step, gate or record happens, never backfilled after later work. A line written late (a forgotten gate or step) carries `deviation: true` and says what ran in between, and the deviation goes under Defaults taken (§7); the file times of the evidence it cites must agree with its place. **Every deviation has an ID**: a `step` line with `deviation: true` carries `id: E-<step>-dev-<n>` (`append` refuses one without it), and a sheet or report cites that ID for it.

  | Kind | Required fields | Written |
  |---|---|---|
  | `step` | `step`, `result` | after every step; a dispatch adds `agent`, `model` (with reason), `brief`, `report`, `minutes`; a loop adds `loop` (`<name> <count>/<limit>`); a deviation adds `deviation: true` and `id: E-<step>-dev-<n>`; a step that reaches a stage no gate marks adds `milestone` and `summary` (§5, Story) |
  | `gate` | `id`, `result` (`pass`, `fail`, `waiting`), `evidence` | every gate evaluation (§5); a `pass` or `waiting` adds `summary` (§5, Story) |
  | `answer` | `sheet`, `item`, `verbatim` | every owner answer, word for word; `sheet: X-INFO` for X-INFO answers |
  | `side_effect` | `action`, `target`, `host_id` | right after each commit, push, PR, comment, reply, resolve, re-request, description update or upload. `target` keys: `commit` `<repo>@<branch>#<change>` (fix, slice or finding id), `push` `<repo>@<branch>@<head sha>`, `pr` `<repo>@<branch>`, others `<repo>#<pr>/<thread or comment id>` |
  | `evidence` | `id`, `claim`, `status` (`confirmed`, `probable`, `unverified`, `refuted`), `artifact` | one per record; optional `kind` (`reproduction`, `check`, `read`, `capture`, `measurement`, `review`; stored as `evidence_kind`), `confidence`, `anchor` |
  | `process` | `command`, `event` (`started`, `stopped`), and `pid` (OS process) or `task_id` (harness background task) | every background process ([R-OPS-01]) |
  | `review` | `round`, `critical`, `high`, `medium`, `low`, `result` | every review round |
  | `baseline` | `repo`, `sha`, `file`, `failing` (a list), `status` (`running`, `done`) | §3 |
  | `learning` | `candidate`, `destination` | G-LEARN (`shared/dod.md`) |
  | `artifact` | `path` (relative to `<run>`, forward slashes), `sha256` (lower-case hex; `append` computes it when left out) | once a file a gate, a sheet or `report.md` cites as proof (a screenshot, a trace, a capture) is final; never `ledger.jsonl` or `state.yaml`. A binary of a type the Vault ignores adds `local: true`: it stays machine-local, a gate may cite it on a machine without it, and this line proves which bytes the run saw. A file pinned too early is pinned again; the newest line of a path counts |

- **Evidence IDs**: `E-<step or gate ID>[-<n>]` from this playbook's own steps; `E-<gate id>` with no suffix names the `gate` line of that gate and is a valid citation on any line, a sheet's or the final message's included, once that gate line exists; an acceptance item's proof uses its `AC-n`, and a pr-review finding, question or observation its `F<n>`, `Q<n>` or `A<n>`. "Gates row", "Evidence row" and the like are lines of that kind; "Processes" are `process` lines with no later `stopped`; the "Handoff block" is `state.yaml` `handoff`, where values kept "in the run state only" (reviewer handles) go.
- **Validate** after creating and after every rewrite: `node "$EOS_CORE/tools/run-state/ledger.mjs" validate <run>` (state keys and subset, every ledger line, no passing gate citing a missing run file, every artifact's file with its sha256, no open run after G-LEARN). Fix a failure before the next step; a wrong line is followed by a correcting line.
- **Side-effects check**: before any action of the `side_effect` list, `node "$EOS_CORE/tools/run-state/ledger.mjs" has <run> --kind side_effect --action <action> --target <target>`. Exit 0: done, never repeated; 1: not done; 2 (unreadable ledger): stop until `validate` passes. An action with an unknown result (timeout, non-2xx) is checked by reading the target before any retry.

### 4a. Redaction at capture

Applies to everything written under `<run>` and every drafted body (ticket text, PR descriptions and comments, logs, network excerpts, quoted code). Replace each match with `<redacted:kind>`, keep the field name, never record a value.
- **Secrets**: `Authorization` values, JWTs (`eyJ` then two dots), private-key blocks, `user:password@` in URLs, cookies, connection strings, the value after a name containing `token`, `secret`, `password`, `passwd`, `pwd`, `key` or `api_key` (after `=`, `:` or as a JSON key), and any other run of 32+ letters, digits and `+/_-=` mixing upper case, lower case and digits (lower-case hex SHAs stay). A hard-coded secret is cited by file and line, never value; a thread or ticket that held one is flagged to the owner, who decides on rotation.
- **Personal data**: e-mail addresses; phone numbers (8 to 15 digits with optional `+`, spaces, dots, dashes or brackets, never an ISO 8601 date or time like `2026-09-03` or `2026-09-03T20:35:46Z`, a SHA, or a host id); end-user names and identifiers. People fields (reporter, assignee, author, avatars) are dropped, except reviewer handles a re-request needs, kept in `handoff.reviewers` only.
- **Automated authors** (PR comments): before the people fields are dropped, record `bot: true | false` and `bot_by: account | text | none`. A comment is automated when the account type says so (the host procedure names the field) or when its own text labels it as an automated or AI review (a header, signature or disclaimer saying a tool or model generated it), even from a person's account; a person's comment that only mentions or quotes a tool is not. Why: a self-labelled AI review posted from a person's account reads like a person's request, yet it is triaged as a tool's claim.
- **Network excerpts**: status, method, path pattern, body shape (keys, counts), never values.
- Then the project's shapes in `<Vault>/projects/<id>/extensions/<playbook>/redaction.md`, when it exists.
- Raw tracker or PR-host responses are never saved: save the redacted extract and record counts per kind (never values) in the capture's `evidence` line.

## 5. Gates

`G<id> · <check | evidence | human> · pass: <predicate over evidence and the run state> · on fail: <step, exit or Finish> · record: <evidence ID and file>`

- Each evaluation appends one `gate` line. A human gate passes only on the owner's own answer in this session; an outward action only on the answer in the session that acts ([R-OUT-01]). An open item blocks only the steps that depend on it.
- **Human gates**: evaluation standing answers and the outward count are §5a, in `shared/sheets.md`; read it before the first human gate.
- **Honesty**: a gate passes only when every file it cites exists under `<run>` and is not empty, and every evidence ID it cites has its `evidence` line (an ID family `E-P1.9` is met by `E-P1.9-1`; `E-<gate id>` is that gate's line, whichever gate cites it; a range `E-X..E-Y` is met when both ends are); write them first, or record `fail`. A file that does not exist is never cited: prose says so ("no design inventory: no frame linked"), and `validate` reads "no X", "X: none" and "X absent" as prose. `validate` refuses the rest.
- **Not run**: a gate whose method cannot run here (no environment, no access) records `fail` with `not run: <reason>` and follows `on fail`, unless its predicate admits a not-run record ("the record exists with status confirmed or not run").
- Every run ends with G-DOD and G-LEARN and is closed: read `shared/dod.md` at Finish and on any exit that ends the run.
- **Story** (plan 013): the owner follows a task by its stages (reproduced, plan made, plan approved, fixed, retested, reviewed, shipped, done), not by step IDs. So a gate line that passes or waits carries `summary`: one plain sentence of what it established, for the owner, in English, redacted (§4a), with no evidence or step ID and at most 160 characters ("Reproduced: saving a draft drops the row; red test at the base", "Go-ahead shown: guard the null customer id, 2 files, 40 min"). The stage a gate means comes from the cockpit's gate map (`tools/cockpit/progress.mjs` `GATE_MILESTONES`); a step that reaches a stage no gate marks adds `milestone`, one key of `MILESTONES` there, and its own `summary` (the diagnosis that names the cause: `diagnosed`). The cockpit shows these lines as the task's timeline.

## 6. Progress line

`<subject> · <phase or gate> · done <n>/<m> · left <what remains, one line> · ETA <min> (estimate <min>) · spend <tokens | min>` ([R-PROG-01])

- `spend` is tokens when the harness reports usage, else `min elapsed` since `started:`. Neither is estimated: `node "$EOS_CORE/tools/run-state/checks.mjs" budget <run>` prints `elapsed_min` (exit 1 means `X-BUDGET`); run it before each progress line. Each run of it is its own `evidence` line (kind `measurement`, id `E-<step or gate id>-time`, its `elapsed_min` in the claim), and the line that prints the time cites that ID: a sheet's Time line cites the run made for the sheet, and each progress line, the final message's included, cites the run made for it. The minutes on a line equal its record, never another record's; a later line with a later measurement is not a mismatch, because each cites its own. **Like with like**: a time line that sets spent minutes against an estimate compares the go-ahead estimate with the minutes since the go-ahead answer (`elapsed_min` now minus `elapsed_min` at the answer, both named), and the scope estimate with the total `elapsed_min`; it never sets the go-ahead estimate against the total.
- Printed at the scope line (§1), every gate, slice end and phase end; written to `progress:` and `elapsed_min:` in `state.yaml`.
- **One estimate.** The scope line's estimate is its own `evidence` line (kind `measurement`, id `E-<scope step id>-estimate`, the minutes and the `shared/estimating.md` row in the claim), so the scope line cites it, never the intake's ID. The go-ahead's estimate is the one that counts after the answer: `plan.md`, the go-ahead sheet, `estimate_min` and `stop_at_min` all use it. When it differs from the scope line's, or changes later (a B answer, `X-SCOPE`), it is restated with a new `evidence` line and the new value replaces the old one everywhere it is written, so no two artifacts carry two estimates.
- `stop_at_min` is a whole minute on the run's clock (`elapsed_min` since `started:`), written when the go-ahead passes (pr-review: at the scope line): the `elapsed_min` at the go-ahead answer plus 1.5 × the go-ahead estimate, rounded up to an integer. The budget is counted from the answer because the minutes before it were spent reaching the estimate, not doing what it estimates. Reaching it is `X-BUDGET` (`shared/exceptions.md`): stop and report, even mid-slice ([R-DEL-02]).

## Before the first sheet

§7 (owner messages, the full label rule and the label check `checks.mjs labels`) is in `shared/sheets.md`: read it before the first sheet, stop, escalation or final message, and before the first human gate. Until then the S0 output (the scope line and the first progress line) already follows it in short: each fact on the line carries its label last, `(confirmed, E-<id>)` or `(probable, E-<id>)`, citing an evidence ID; the defaults taken are listed with the fact each rests on labelled; and the text is in the owner's language ([R-LANG-01]).

## 8. Missing information

Before the go-ahead, never stop to ask: take a default (a missing binding takes its §2 default), list it under Defaults taken, and mark dependent claims `probable`; a step that says "stop" still stops. After the go-ahead: `X-INFO` (`shared/exceptions.md`).

## 9. References read on demand

Each opens with "Read when: ..."; read it when that fires, not before.

| File | Read when |
|---|---|
| `shared/state.yaml` | creating the run (§4) |
| `shared/merged-subject.md` | intake finds the ticket done or the PR merged, declined or superseded |
| `shared/estimating.md` | writing an estimate (scope line, go-ahead or review sheet, `X-SCOPE`) |
| `shared/host-<pr_host>.md` and the project's EP-pr (`<Vault>/` + `pr_api.ep`) | before the run's first PR-host call, reads included |
| `shared/outward.md` | before rendering the first ship, replies or verdict item, or the first PR-host or tracker write |
| `shared/exceptions.md` | an exit fires (X-INFO, X-DEP, X-SCOPE, X-REPEAT, X-BUDGET, X-ENV, X-BLOCKED, X-SAFETY), or a loop hits its limit |
| `shared/review-brief.md` | the review step (bug-resolution, feature-development, pr-feedback) |
| `shared/ac-verify.md` | choosing the proof methods for the go-ahead, and the first AC verification (bug-resolution, feature-development) |
| `shared/dod.md` | Finish, or an exit that ends the run |
| `shared/final-message.md` | writing a message that hands control back: a sheet's summary, a stop, the final message (§7) |
| `shared/sheets.md` (§5a, §7) | before the first sheet, stop, escalation or final message, and before the first human gate |
| `shared/workspace.md` (§2a, §2b, §2c, §3) | a step makes or reuses a worktree, writes a reproduction or acceptance spec, writes the go-ahead's file list or a size-L plan, runs a bound check or starts a baseline |
| `shared/knowledge.md` (§10) | the step that maps the area (context, impact or change map), before the first human sheet when no step has mapped it, and G-LEARN |

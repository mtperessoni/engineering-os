# Run contract

Read at S0 of every playbook, before its step 1. It holds only what every run needs from the start; everything else is a reference read when its trigger fires (§9), so a run pays only for the parts it reaches. Rules are cited by ID ([R-...]), never restated. A cited rule not in the loaded rules is in `$EOS_CORE/rules/index.md`, section "Rules loaded on their trigger"; read it when the citing step runs. In the installed skill this folder is `shared/`; in Core it is `$EOS_CORE/playbooks/_shared/`.

## 1. Paths and project resolution

- `$EOS_CORE` is the Core checkout (`$env:EOS_CORE` in PowerShell). Core holds no machine path: the Vault location and the folders to search live in git-ignored `local/` files that the resolver reads.
- **Resolve the project** first:
  `node "$EOS_CORE/tools/which-lite.mjs" --cwd <the session's folder> --hint <the first PR URL or ticket key in the owner's prompt> --locate`
  (no `--hint` when the prompt has neither). It matches the hint, then the folder's git remotes, then the repositories below the folder (a workspace root, a `*-worktrees` folder), and prints the active project only: `id:`; `vault:` (this is `<Vault>`); the `scope:` lines, inside which all work stays ([R-PROJ-01]); `repo: <key>`; and `checkout.<key>: <path>`, the main checkout (`<main>`) of each repository found. When it prints no `checkout.<key>` line (no `roots.yaml`, or no match), a step that needs `<main>` uses the folder the resolver ran in when that folder is the repository's checkout; otherwise that step stops as an `X-INFO` default listed on the sheet. `repo: ?` with `candidates:` is never a stop before the go-ahead: take the repository the ticket or PR implies, else the first candidate, and list it under Defaults taken. Exit 1 (`inbox/unregistered`) or 2 (ambiguous, or an unreadable registry): stop and tell the owner; never pick a project yourself, because a ticket read with another project's maps gives a confident, wrong answer.
- Project files are `<Vault>/projects/<id>/...`: `project.yaml`, the maps (`environment.md`, `conventions.md`), `extensions/<playbook>/`.
- `<run>` is this run's folder (§4); every artifact named by a bare path (`intake.md`, `plan.md`, `evidence/`, `verification/`, `ship/`, `subagents/`, `report.md`, `state.yaml`, `ledger.jsonl`) lives there. Only two artifacts live in a repository: reproduction specs in the `repro` binding's folder (git-ignored, copied to `<run>/evidence/`) and a size-L plan in `changes/NNN-<slug>/` ([R-DEL-05]).
- **S0 order**: resolve; run state (§4: create or resume); bindings (§2); intake (the playbook's own, redacted per §4a), and when it finds the ticket done or the PR merged, declined or superseded, read `shared/merged-subject.md` next; then the **scope line**, the first progress line (§6) with goal, route, estimate (`shared/estimating.md`) and defaults taken. The scope line follows intake because all three depend on what intake found.

## 2. Bindings

- **Repository key**: the `repos.<key>` whose `remote` matches the PR's repository (PR playbooks), or each repository the context map, impact map or attribution names; before either exists, the resolver's `repo:` line. Each key gets a `repos.<key>` entry in `state.yaml`.
- **Value per repository**: a binding is one value or a map by repository key (`bindings.<name>.<key>`); a key the map lacks is a missing binding.
- **Kinds**: `skill: <name>`: invoke it. `recipe: "<map>, <section>"`: follow that section step by step (`recipe: "shared/run-contract.md, <section>"` names one of this file). `cmd: <command>`: run it, output to a file ([R-OPS-02]); a `cmd` naming another binding runs that binding's value for the same repository. `kind: none`: the playbook's own method. `after: <skill>`: invoke it once the first is done (a registration step; it never makes the worktree). A team skill wins over a generic one.
- **Adapter**: a binding with `adapter: <path>` is used only as `<Vault>/` + that path says (what to pass, which of the skill's approvals, retries and runners to skip, how its verdicts map to `confirmed` or `probable`, when not to use it). It wins over the skill's own text and never removes a gate of the playbook.
- **Approved files.** The go-ahead's file list is written to `<run>/approved-files.txt` (one path or glob per line) when the go-ahead passes; before each commit and at each slice end, `node "$EOS_CORE/tools/run-state/checks.mjs" files --approved <run>/approved-files.txt --repo <worktree> --base <base sha>` lists every changed file outside it (exit 1), which reopens the go-ahead with the delta ([R-SCOPE-03]).
- **Check commands**: `test_cmd`, `lint_cmd`, `typecheck_cmd` and `full_suite`, per repository; placeholders (`<path>`, `<files>`, `<lib>`, `<checkout>`) come from the approved file list and the worktree. A step names bindings, never commands, and never invents one.
- **Missing binding**: never a stop before the go-ahead. Take the default, write it under Defaults taken (the owner corrects it there), and mark claims that rest on it `probable`:
  - `tracker`: `kind: none`; the owner pastes the ticket (external claims `probable`); no ticket comment is drafted.
  - `tests`, `test_cmd`, `lint_cmd`, `typecheck_cmd`, `full_suite`: the repository's own entry points, first match: `scripts/gates.sh` targets (`one <path>`, `lint-files <files>`, `lint`, `offline`); the `package.json` scripts (`test`, `lint`, `typecheck` or `type-check`) through the lockfile's package manager; the commands its `AGENTS.md`, `CLAUDE.md` or README names. None: listed as not run.
  - `workspace`: §2a. `repro`: `kind: none`, drafted under `<run>/evidence/repro/`. `design`, `ac_verify`: `kind: none`. `review` lenses: none, core passes only.
  - `pr`, or `pr_api.ep` for `route: rest`: every PR-host write stops at its sheet as `X-DEP`; reads still run with the host procedure.
  - `pr_base`: the remote's default branch (`git symbolic-ref refs/remotes/origin/HEAD`), marked as a default on every sheet that shows it, because a wrong base is the most expensive mistake of a PR.

### 2a. Worktree recipe

The default `workspace` recipe and the detached worktree of §3; commands run against `<main>` (`git -C <main>`), output to a file.
1. **When and where**: only when a step needs one, and a ticket branch only after intake shows work to do (a merged or done subject gets none). Path: the project's second `paths` glob with `*` replaced by the subject in lower case, when `project.yaml` still has one; else `<main>-<subject>`, beside the main checkout; a detached one adds `-base-<sha12>`. Never inside another checkout.
2. **Make**, after `git -C <main> fetch origin`: new branch `git -C <main> worktree add -b <branch> <path> origin/<pr_base>`, never from another branch (name from the conventions map, else `<fix | feat | chore>/<subject>`); that commit is the base SHA (§3). Existing PR branch: `worktree add <path> <branch>`, or `--track -b <branch> <path> origin/<branch>` when not local. Detached: `worktree add --detach <path> <sha>`.
3. **Prepare**: copy the git-ignored files `.worktreeinclude` lists (never printed); run the setup step (`scripts/gates.sh setup`, else the install command of the agent file or README), output to a file; then the `after:` skill.
4. **Record** the path in `repos.<key>.worktree` and a `step` line that says `made: this run`.
5. **Remove** at Finish only worktrees this run made: when `git -C <path> status --porcelain` is empty and nothing is unpushed, `git -C <main> worktree remove <path>`, never `--force`; unlink a linked folder inside (a `node_modules` junction) first, by the project's removal recipe when it has one. Anything else stays and is listed in the report.

## 3. Baseline

Once per repository and base SHA, before the first edit of that repository.
1. **When**: at the step the playbook names, and only for a repository the run will change or test. A handoff, an analysis or a verify-only route needs no full suite; a pilot run that started one before attribution stopped it unused.
2. **Base SHA**: `origin/<pr_base>` at the branch cut, the PR head (pr-feedback), the merge base (pr-review); recorded in `repos.<key>.base`. Read it with `git rev-parse <ref>`, and read every SHA, count or diff a gate or sheet relies on through the token proxy's passthrough ([R-TOOL-01]); a compacted `git log` once showed a merge tip's second parent as the base.
3. **Reuse** a `baseline` line `done` for the same repository and SHA whose file exists.
4. **Run** in a detached worktree at the base SHA (the project's detached recipe, else §2a), never in the edited tree: the full suite (`full_suite`, else `test_cmd` over the repository, else the §2 default) in the background ([R-OPS-02]); then, once the approved plan lists the files, their related checks (`test_cmd`, `lint_cmd`, `typecheck_cmd`, a bound build) before the first edit. pr-review runs the related tests only. Output to `<run>/evidence/baseline-<repo>-<sha12>.txt` through the token proxy's passthrough ([R-TOOL-01]).
5. **Record** a `baseline` line `running` and a `process` line `started`; at the end, `process` `stopped` and `baseline` `done` with the failing IDs (the newest line wins). "Failures in the baseline" holds when every failing ID at HEAD is in it; `running` makes the gate wait; missing fails it. An unbound check is listed as not run, never guessed.

## 4. Run state

`state.yaml` is the current status, rewritten in place; `ledger.jsonl` is the history, append-only. Markdown is only for what the owner reads (sheets, `report.md`), written by the session running the playbook, never by a subagent.

- **Folder**: `<Vault>/runs/<id>/<YYYY-MM-DD>-<playbook>-<subject>-r<N>/`. Subject: the ticket key, else a title slug; `pr-<repo>-<n>` for the PR playbooks. `N` = 1 + earlier folders of the same playbook and subject, any date.
- **Re-entry**: look for `<Vault>/runs/<id>/*-<playbook>-<subject>-r*/state.yaml` first. Status `active`, `waiting-human` or `blocked`: read it and its ledger (`side_effect`, `answer`, `gate` lines first) and resume at `next:`, unless the playbook's own re-entry rule closes it (a PR head that moved). Only closed runs (`done`, `partial`, `abandoned`): start the next `N` with `previous:` set. The run state and git win over recollection.
- **Create** `state.yaml` from `shared/state.yaml` (the template lists the keys); `playbook`, `subject`, `run`, `previous`, `started` are written once. Strict YAML subset of `$EOS_CORE/tools/lib/yaml-subset.mjs`. Rewrite it after every step with `next:` and `elapsed_min`; never append history.
- **Ledger**: append only with `node "$EOS_CORE/tools/run-state/ledger.mjs" append <run> <kind> <json | @file>` (awkward JSON goes in a file under `<run>`); never by hand, never edited. The script checks fields, refuses credential-shaped values and adds `ts`.

  | Kind | Required fields | Written |
  |---|---|---|
  | `step` | `step`, `result` | after every step; a dispatch adds `agent`, `model` (with reason), `brief`, `report`, `minutes`; a loop adds `loop` (`<name> <count>/<limit>`); a deviation adds `deviation: true` |
  | `gate` | `id`, `result` (`pass`, `fail`, `waiting`), `evidence` | every gate evaluation (§5) |
  | `answer` | `sheet`, `item`, `verbatim` | every owner answer, word for word; `sheet: X-INFO` for X-INFO answers |
  | `side_effect` | `action`, `target`, `host_id` | right after each commit, push, PR, comment, reply, resolve, re-request, description update or upload. `target` keys: `commit` `<repo>@<branch>#<change>` (fix, slice or finding id), `push` `<repo>@<branch>@<head sha>`, `pr` `<repo>@<branch>`, others `<repo>#<pr>/<thread or comment id>` |
  | `evidence` | `id`, `claim`, `status` (`confirmed`, `probable`, `unverified`, `refuted`), `artifact` | one per record; optional `kind` (`reproduction`, `check`, `read`, `capture`, `measurement`, `review`; stored as `evidence_kind`), `confidence`, `anchor` |
  | `process` | `command`, `event` (`started`, `stopped`), and `pid` (OS process) or `task_id` (harness background task) | every background process ([R-OPS-01]) |
  | `review` | `round`, `critical`, `high`, `medium`, `low`, `result` | every review round |
  | `baseline` | `repo`, `sha`, `file`, `failing` (a list), `status` (`running`, `done`) | §3 |
  | `learning` | `candidate`, `destination` | G-LEARN (`shared/dod.md`) |

- **Evidence IDs**: `E-<step or gate ID>[-<n>]` from this playbook's own steps; an acceptance item's proof uses its `AC-n`. "Gates row", "Evidence row" and the like are lines of that kind; "Processes" are `process` lines with no later `stopped`; the "Handoff block" is `state.yaml` `handoff`, where values kept "in the run state only" (reviewer handles) go.
- **Validate** after creating and after every rewrite: `node "$EOS_CORE/tools/run-state/ledger.mjs" validate <run>` (state keys and subset, every ledger line, no passing gate citing a missing run file, no open run after G-LEARN). Fix a failure before the next step; a wrong line is followed by a correcting line.
- **Side-effects check**: before any action of the `side_effect` list, `node "$EOS_CORE/tools/run-state/ledger.mjs" has <run> --kind side_effect --action <action> --target <target>`. Exit 0: done, never repeated; 1: not done; 2 (unreadable ledger): stop until `validate` passes. An action with an unknown result (timeout, non-2xx) is checked by reading the target before any retry.

### 4a. Redaction at capture

Applies to everything written under `<run>` and every drafted body (ticket text, PR descriptions and comments, logs, network excerpts, quoted code). Replace each match with `<redacted:kind>`, keep the field name, never record a value.
- **Secrets**: `Authorization` values, JWTs (`eyJ` then two dots), private-key blocks, `user:password@` in URLs, cookies, connection strings, the value after a name containing `token`, `secret`, `password`, `passwd`, `pwd`, `key` or `api_key` (after `=`, `:` or as a JSON key), and any other run of 32+ letters, digits and `+/_-=` mixing upper case, lower case and digits (lower-case hex SHAs stay). A hard-coded secret is cited by file and line, never value; a thread or ticket that held one is flagged to the owner, who decides on rotation.
- **Personal data**: e-mail addresses; phone numbers (8 to 15 digits with optional `+`, spaces, dots, dashes or brackets, never an ISO 8601 date or time like `2026-09-03` or `2026-09-03T20:35:46Z`, a SHA, or a host id); end-user names and identifiers. People fields (reporter, assignee, author, avatars) are dropped, except reviewer handles a re-request needs, kept in `handoff.reviewers` only.
- **Network excerpts**: status, method, path pattern, body shape (keys, counts), never values.
- Then the project's shapes in `<Vault>/projects/<id>/extensions/<playbook>/redaction.md`, when it exists.
- Raw tracker or PR-host responses are never saved: save the redacted extract and record counts per kind (never values) in the capture's `evidence` line.

## 5. Gates

`G<id> · <check | evidence | human> · pass: <predicate over evidence and the run state> · on fail: <step, exit or Finish> · record: <evidence ID and file>`

- Each evaluation appends one `gate` line. A human gate passes only on the owner's own answer in this session; an outward action only on the answer in the session that acts ([R-OUT-01]). An open item blocks only the steps that depend on it.
- **Honesty**: a gate passes only when every file it cites exists under `<run>`; write it first, or record `fail`. `validate` refuses the rest.
- **Not run**: a gate whose method cannot run here (no environment, no access) records `fail` with `not run: <reason>` and follows `on fail`, unless its predicate admits a not-run record ("the record exists with status confirmed or not run").
- Every run ends with G-DOD and G-LEARN and is closed: read `shared/dod.md` at Finish and on any exit that ends the run.

## 6. Progress line

`<subject> · <phase or gate> · done <n>/<m> · left <what remains, one line> · ETA <min> (estimate <min>) · spend <tokens | min>` ([R-PROG-01])

- `spend` is tokens when the harness reports usage, else `min elapsed` since `started:`. Neither is estimated: `node "$EOS_CORE/tools/run-state/checks.mjs" budget <run>` prints `elapsed_min` (exit 1 means `X-BUDGET`); run it before each progress line.
- Printed at the scope line (§1), every gate, slice end and phase end; written to `progress:` and `elapsed_min:` in `state.yaml`.
- `stop_at_min` = 1.5 × the approved estimate, written when the go-ahead passes (pr-review: at the scope line). Reaching it is `X-BUDGET` (`shared/exceptions.md`): stop and report, even mid-slice ([R-DEL-02]).

## 7. Owner messages

- Every message that hands control back (a sheet, a stop, an escalation, the end of a run) ends with **numbered choices**, each saying what it does, and a recommendation; prose alone leaves the owner to invent the next step.
- **Defaults taken** lists every default and every deviation from the playbook (a step skipped, reordered or changed, and why); each deviation also gets `deviation: true` on its `step` line and a playbook-feedback line at G-LEARN.
- Every claim says `confirmed` or `probable` with an evidence ID ([R-EVID-01]). Messages go in the owner's language, the language the owner chats in; artifacts in English ([R-LANG-01]).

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
| `shared/ac-verify.md` | the first AC verification (bug-resolution, feature-development) |
| `shared/dod.md` | Finish, or an exit that ends the run |

## 10. Knowledge

The project's knowledge is `<Vault>/projects/<id>/INDEX.md`, one line per entry, generated by `node "$EOS_CORE/tools/knowledge/index.mjs" --project <Vault>/projects/<id>`.
- **Look up** at the step that maps the area (context map, impact map, change map) and again before the first human sheet: search `INDEX.md` for the area's terms (components, endpoints, libraries, symptom words) and open at most three entries. An entry is a lead, not proof: a claim that rests on one is an `evidence` line with `source: knowledge/<id>` and stays `probable` until this run checks it. A missing `INDEX.md` is not a stop; say "no knowledge index" on the sheet.
- **Write back** at G-LEARN, to the destinations of [R-LEARN-01]: a `project` candidate is appended to `<Vault>/projects/<id>/inbox.md` as `- <date> <run> <candidate>`; a `promotion` candidate to `<Vault>/promotion-queue.md`, worded without project names; playbook feedback stays in the ledger, destination `playbook-feedback`. Entries follow `docs/standards/knowledge-entry.md`; a run never edits entries itself.

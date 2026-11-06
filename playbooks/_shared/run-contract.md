# Run contract

The one text every v0 playbook reads at S0, before its step 1. It defines what the four playbooks share; a playbook's own steps say where each part runs and add only what is theirs. Rules are cited by ID ([R-...]) and never restated. Formats come from the playbook standard, `$EOS_CORE/docs/standards/playbook-authoring/` (cited below as "the standard"). In the installed skill this file is `shared/run-contract.md`; in Core it is `$EOS_CORE/playbooks/_shared/run-contract.md`.

## 1. Paths

- `$EOS_CORE` is the Core checkout (`$env:EOS_CORE` in PowerShell). Every Core file is named `$EOS_CORE/...`.
- `<Vault>` is the parent of the `projects/` and `runs/` folders in the scope lines which-lite prints (`scope: <Vault>/projects/<id>/`, `scope: <Vault>/runs/<id>/`). Every project file is `<Vault>/projects/<id>/...`: `project.yaml`, the maps (`environment.md`, `conventions.md`) and `extensions/<playbook>/`.
- `<run>` is this run's folder (§4). Every artifact a playbook names by a bare path (`intake.md`, `plan.md`, `evidence/`, `verification/`, `ship/`, `report.md`, `state.yaml`, `ledger.jsonl`) lives under `<run>`.
- Only two artifacts live in a repository: reproduction specs in the folder the `repro` binding names (git-ignored, copied to `<run>/evidence/`) and a size-L plan in `changes/NNN-<slug>/` ([R-DEL-05]).

## 2. Bindings

- **Repository key.** The `repos.<key>` of `project.yaml` whose `remote` matches the PR's repository (PR playbooks), or each repository the context map, impact map or attribution names; before either exists, the `repo:` line which-lite printed. Each key gets a `repos.<key>` entry in `state.yaml`.
- **Value per repository.** A binding is either one value or a map by repository key; for a repository, use `bindings.<name>.<key>`. A key the map lacks is a missing binding (below).
- **Kinds.** `skill: <name>`: invoke that skill. `recipe: "<map>, <section>"`: follow that section of the project's map, step by step; `recipe: "shared/run-contract.md, <section>"` names a recipe of this contract (§2a). `cmd: <command>`: run it, output to a file ([R-TEST-04]); when `<command>` names another binding (`cmd: test_cmd`), run that binding's value for the same repository. `kind: none`: nothing is bound; the playbook's own method applies. `after: <skill>` beside a recipe or skill: invoke that skill once the first is done (a registration step, such as adding the worktree to an editor workspace; it never makes the worktree). A team skill wins over any generic one.
- **Adapter.** A binding with `adapter: <path>` is used only as `<Vault>/` + that path says: what to pass, which of the skill's own approvals, retries and runners to skip, how its verdicts map to `confirmed` or `probable`, and the cases it must not be used for. The adapter wins over the skill's own text; it never removes a gate of the playbook.
- **Check commands.** `test_cmd`, `lint_cmd`, `typecheck_cmd` and `full_suite` are commands per repository. Their placeholders (`<path>`, `<files>`, `<lib>`, `<checkout>`) are filled from the approved file list and the worktree in use; a check with neither a binding nor a default below is not run and is listed as such (§3).
- A playbook step names bindings, never commands; it never invents a command the bindings or the defaults below do not give.
- **Missing binding.** A binding the project lacks is never a stop before the go-ahead. The playbook takes the default of this list, writes it on the sheet's "Defaults taken" line, where the owner corrects it, and claims that rest on it are `probable` (§8):
  - `tracker`: `kind: none`; the owner pastes the ticket text (every external claim `probable`), and no ticket comment is drafted as an outward item.
  - `tests`, `test_cmd`, `lint_cmd`, `typecheck_cmd`, `full_suite`: the repository's own entry points, read from its files, first match wins: `scripts/gates.sh` targets when the file exists (`one <path>`, `lint-files <files>`, `lint`, `offline`); else the `package.json` scripts (`test`, `lint`, `typecheck` or `type-check`), run through the package manager its lockfile names; else the test, lint and type commands the repository's agent file (`AGENTS.md`, `CLAUDE.md`) or README names. None of them: the check is not run and is listed (§3).
  - `workspace`: the worktree recipe of §2a (a branch worktree for edits, a detached one for a baseline or a review).
  - `pr`, or `pr_api.ep` for a `route: rest`: no route, so every PR-host write stops at the ship sheet as `X-DEP` (§10); PR-host reads still run with the host procedure.
  - `pr_base`: the remote's default branch (`git symbolic-ref refs/remotes/origin/HEAD`), marked as a default on the sheet, because a wrong base is the most expensive mistake of a PR (§10).
  - `repro`: `kind: none`; a reproduction is drafted under `<run>/evidence/repro/`.
  - `design`, `ac_verify`: `kind: none`; the playbook's own method.
  - `review` lenses: none; the core passes only, listed on the sheet.

### 2a. Worktree recipe

The default `workspace` recipe and the detached worktree of §3. Commands run against the main checkout (`git -C <main>`), output to a file.
1. **Path**: the repository's second `paths` glob in `project.yaml` with `*` replaced by the subject in lower case; else `<main>-<subject>`. A detached worktree adds `-base-<first 12 hex of the SHA>`. Never inside the main checkout or another worktree.
2. **Make**, after `git -C <main> fetch origin`: a new branch, `git -C <main> worktree add -b <branch> <path> origin/<pr_base>` (branch name from the project's conventions map, else `<fix | feat | chore>/<subject>`); an existing PR branch, `git -C <main> worktree add <path> <branch>`, or with `--track -b <branch> <path> origin/<branch>` when it is not local; detached, `git -C <main> worktree add --detach <path> <sha>`.
3. **Prepare**: copy the git-ignored files the repository's `.worktreeinclude` lists, when it exists (never printed); run the repository's setup step when it has one (`scripts/gates.sh setup`, else the install command its agent file or README names), output to a file. Then the binding's `after:` skill, if any.
4. **Record** the path in `repos.<key>.worktree` of `state.yaml` and a `step` line in the ledger.
5. **Remove** only worktrees this run made, at Finish: after `git -C <path> status --porcelain` is empty and nothing of the run is unpushed, `git -C <main> worktree remove <path>`, never `--force`. A linked folder inside it (a `node_modules` junction) is unlinked first, by the project's removal recipe when it has one. Anything else stays and is listed in the report.

## 3. Baseline

Once per repository and base SHA, before the first edit of that repository; the playbook names the step and the base SHA.

1. **Base SHA**: the commit the work starts from (`origin/<pr_base>` at the branch cut, the PR head for pr-feedback, the merge base for pr-review). Record it in `repos.<key>.base` of `state.yaml`.
2. **Reuse**: a `baseline` ledger line with status `done` for the same repository and SHA whose file exists is reused; nothing reruns.
3. **Run**, in a detached worktree at the base SHA made by the project's detached-worktree recipe (else §2a), never in the tree being edited: the full suite first, then, once the approved plan lists the files, the related checks of those files (their tests with `test_cmd`, then `lint_cmd`, `typecheck_cmd` and a build binding when bound), added to the same baseline before the first edit. A baseline started before the plan exists has its full-suite part only; the related part is not a reuse case (step 2) until it ran. The full suite is (the `full_suite` binding, else `test_cmd` over the whole repository, else the default of §2) started in the background ([R-OPS-02]). pr-review runs the related tests only. Output to `<run>/evidence/baseline-<repo>-<sha>.txt` (first 12 hex digits), via the token proxy's passthrough ([R-TOOL-01]).
4. **Record** a `baseline` ledger line (repository, SHA, file, failing test and check IDs, status `running`) and a `process` line (`event: started`) with the background PID; when it ends, a `process` line `stopped` and a new `baseline` line with status `done` and the failing IDs. The newest `baseline` line of a repository and SHA is its baseline.
5. **Use**: a predicate "failures in the baseline" holds when every failing ID at HEAD appears in the baseline of that repository. A baseline still `running` makes the gate wait; a missing baseline fails it. An unbound check is listed as not run in the report, never replaced by a guess.

## 4. Run state

Two files per run: `state.yaml`, the current status, rewritten in place; and `ledger.jsonl`, the history, append-only. Markdown is only for what the owner reads (the sheets and `report.md`).

- **Folder**: `<run>` = `<Vault>/runs/<id>/<YYYY-MM-DD>-<playbook>-<subject>-r<N>/`. Subject: the ticket key, else a slug of the title (bug-resolution, feature-development); `pr-<repo>-<n>` (pr-review, pr-feedback). `N` is 1 plus the number of earlier folders of the same playbook and subject, on any date, so a second round never reuses a folder and nothing is overwritten.
- **Re-entry**: before creating, look for `<Vault>/runs/<id>/*-<playbook>-<subject>-r*/state.yaml`. One whose `status` is not `done`: read it and its ledger (the `side_effect`, `answer` and `gate` lines first), and resume at its `next:` (the standard's branching-and-exceptions.md §5). Only `done` runs: start a new run (the next `N`) with `previous:` set to the newest folder name. The run state and git win over recollection.
- **Create** `state.yaml` from `shared/state.yaml` (the template's comments may stay); `playbook`, `subject`, `run`, `previous` and `started` are written once. Then `validate` (below). No secrets or personal data (§4a).
- **state.yaml** holds the current status only: `playbook`, `subject`, `run` (`r<N>`), `previous`, `status` (`active | waiting-human | blocked | done | partial | abandoned`), `next`, `route`, `started`, `elapsed_min`, `stop_at_min`, `repos` (a map by repository key of `branch`, `base`, `anchor`, `worktree`), the `handoff` map, and the progress fields of §6. It is in the strict YAML subset of `$EOS_CORE/tools/lib/yaml-subset.mjs` (block maps at most three levels, flow lists of scalars, `~` for none). Rewrite it after every step; never append history to it.
- **ledger.jsonl**: one JSON object per line, never edited or deleted, appended only through the script, never by hand:
  `node "$EOS_CORE/tools/run-state/ledger.mjs" append <run> <kind> <json | @file>`
  The script checks the kind's fields, refuses a credential-shaped value, adds `ts` and `kind`, and appends the line whole. A JSON argument that is awkward to quote in the shell goes in a file under `<run>` and is passed as `@<file>`. Kinds and their fields (extra fields are kept):

  | Kind | Required fields | Written |
  |---|---|---|
  | `step` | `step`, `result` | after every step; a subagent dispatch adds `agent`, `model` (with reason), `brief`, `report`, `minutes`; a loop adds `loop` (`<name> <count>/<limit>`) |
  | `gate` | `id`, `result` (`pass`, `fail`, `waiting`), `evidence` | every gate evaluation (GT-07) |
  | `answer` | `sheet`, `item`, `verbatim` | every owner answer, word for word, with its sheet and item number (GT-04); an `X-INFO` answer uses `sheet: X-INFO` |
  | `side_effect` | `action`, `target`, `host_id` | right after each commit, push, PR, comment, reply, resolve, re-request, description update or upload; `target` is `<repo key>` or `<repo key>#<pr>/<thread or comment id>` |
  | `evidence` | `id`, `claim`, `status` (`confirmed`, `probable`, `unverified`, `refuted`), `artifact` | one per record; `kind`, `confidence`, `anchor` when known; an acceptance item's proof uses its `AC-n` as `id` |
  | `process` | `pid`, `command`, `event` (`started`, `stopped`) | every background process, started and stopped ([R-OPS-01]) |
  | `review` | `round`, `critical`, `high`, `medium`, `low`, `result` | every review round (§7) |
  | `baseline` | `repo`, `sha`, `file`, `failing` (a list), `status` (`running`, `done`) | §3 |
  | `learning` | `candidate`, `destination` | G-LEARN: each candidate, `nothing worth keeping: <reason>` with destination `none`, and each playbook-feedback item with destination `playbook-feedback` |

- **Names the playbooks use**: "Answers" are the `answer` lines; "Side effects" the `side_effect` lines; "Gates row", "Evidence row", "Review row", "Baseline row", "Steps row" and "Subagents row" are a line of the matching kind; "Processes" are the `process` lines without a later `stopped`; the "Learning section" is the `learning` lines; the "Handoff block" is the `handoff` map of `state.yaml`; values a playbook keeps "in the run state only" (reviewer handles) go to `handoff`, never to the ledger.
- **Validate** after creating and after every rewrite of `state.yaml`: `node "$EOS_CORE/tools/run-state/ledger.mjs" validate <run>` (the subset and the keys of `state.yaml`, every ledger line with its kind's fields; a failure names the key or the line number). A failure is fixed before the next step; a ledger line is never rewritten, a wrong one is followed by a correcting line.

### 4a. Redaction at capture (EV-02)
Applies to everything written under `<run>` and to every drafted body: ticket text, PR descriptions and comments, logs, network excerpts, code quoted as evidence.
- **Secrets**: tokens, keys, passwords, connection strings, cookies, `Authorization` headers, and any value of a variable or field whose name says secret, token, key or password. Replace the value with `<redacted:kind>`; keep the name. A finding about a hard-coded secret quotes the file and line, never the value.
- **Personal data**: e-mail addresses, phone numbers, end-user names and identifiers. People fields of the tracker or PR host (reporter, assignee, author, avatars) are dropped, except what a later step needs (reviewer handles for a re-request), kept in `state.yaml` `handoff.reviewers` only.
- **Network excerpts**: status, method, path pattern and body shape (keys, counts), never field values.
- The project may add names to redact in `<Vault>/projects/<id>/extensions/<playbook>/redaction.md`; read it when it exists.
- Raw responses of the tracker or the PR host are never saved; save the redacted extract.
- **Keep current**: `next:` in `state.yaml` after every step; one `step` line per step; one `gate` line per gate evaluation (GT-07); every owner answer verbatim with its sheet and item number in an `answer` line (GT-04); one `evidence` line per record; every background PID in a `process` line, and a `stopped` line when stopped ([R-OPS-01]).
- **Side effects**: one `side_effect` line per commit, push, PR, comment, reply, resolve, re-request, description update or upload, with the host's id, appended right after the action. Before any such action, ask the ledger: `node "$EOS_CORE/tools/run-state/ledger.mjs" has <run> --kind side_effect --action <action> --target <target>`. Exit 0 means it is done, and it is never repeated; exit 1 means not done; exit 2 (an unreadable ledger) stops the action until `validate` passes. An action whose result is unknown (timeout, a non-2xx) is checked by a read of the target before any retry.

## 5. Gates

Each gate is one line, in the standard's types (gates-and-evidence.md §1-§2):

`G<id> · <check | evidence | human> · pass: <predicate over evidence and the run state> · on fail: <step, exit or Finish> · record: <evidence ID and file>`

Each evaluation appends its `gate` line. A human gate passes only on the owner's answer in this session (GT-03); an item left open blocks only the steps that depend on it. Every playbook ends with these two, in order:

- `G-DOD · evidence · pass: every DOD-n of the playbook has an evidence ID in the ledger, and H-1 to H-5 of gates-and-evidence.md §3 hold · on fail: complete the item, or list it under Not done with outcome partial · record: E-G-DOD, the DoD table in report.md`
- `G-LEARN · evidence · pass: the ledger holds at most 3 learning candidates or one learning line "nothing worth keeping: <reason>" ([R-LEARN-01]), and every gate fail, exit and deviation of this run as a playbook-feedback learning line · on fail: complete it · record: E-G-LEARN`

`report.md` is written between them; its DoD status is the G-DOD table, each item with its evidence ID.

## 6. Progress line

The line of gates-and-evidence.md §3, verbatim, after a subject prefix ([R-PROG-01]):

`<subject> · <phase or gate> · done <n>/<m> · left <what remains, one line> · ETA <min> (estimate <min>) · spend <tokens | min>`

- `spend` is tokens when the harness reports usage, else elapsed minutes since `started:`, labelled `min elapsed`; never estimated.
- Printed at S0 after intake (the first print adds goal, route, estimate and the defaults taken), at every gate, every slice end and every phase end, and written to `progress:` and `elapsed_min:` in `state.yaml`.
- `stop_at_min` = 1.5 × the approved estimate, written when the go-ahead passes (pr-review: at the scope line). An `elapsed_min` at or past it is `X-BUDGET`: stop and report, even mid-slice ([R-DEL-02]).

## 7. Review

One read-only reviewer subagent ([R-AGT-01], [R-AGT-02], [R-AGT-03]) briefed with the project's EP-review prompt the playbook names, over the combined diff of every repository of the run (base SHA to HEAD each) and the approved acceptance items. It reads and reports; it never edits, posts or approves. Its findings are `probable` until this session checks them (EV-04). Critical and High are fixed under the playbook's fix step and rechecked against the fix diff only; Medium and Low ride along or go to Not done. Say `review: N/5` each round and append a `review` line. Stop and ask the owner when a round has more Critical plus High than the one before, or when a Critical or High is open at 5/5 ([R-REV-01]). pr-review is itself the review; this section does not apply to it.

## 8. Missing information

- **Before the go-ahead**: never stop to ask. Take a default (a missing binding takes the one of §2), list it on the sheet's "Defaults taken" line, where the owner corrects it; claims that rest on it are `probable`. A step that says "stop" still stops.
- **After the go-ahead**: `X-INFO` (branching-and-exceptions.md §4): ask once, at most 5 questions each with a proposed default, record the answer verbatim (an `answer` line), and meanwhile run only steps that do not depend on it.

## 9. Outward items

Nothing leaves the machine before the owner's answer in this session ([R-OUT-01], GT-03).

- **One item per repository and per action**: a push, a PR, a ticket comment, each reply, each resolve, a re-request, a verdict. Answers: A yes, B yes with edits, C no; C goes to Next.
- **Group line**: the sheet may offer one explicit line ("2.* A as drafted") naming the items it covers; its answer is an answer to each. No other grouping.
- **Final body seen**: every body is rendered to a file under `<run>/ship/` and shown in full on the sheet. A B answer re-renders the edited body, shows it, and waits for a new yes; an unseen body is never posted.
- **After each action**: append its `side_effect` line (§4), then re-read what the host or tracker stored and compare it with the rendered file.

## 10. PR host

- **Procedure.** Before the first PR-host call of a run, read the host procedure `shared/host-<pr_host>.md` and the project's EP-pr, `<Vault>/` + the `pr_api.ep` binding. The host procedure gives endpoints, payloads, credentials and traps; EP-pr gives the project's delta (route and base per repository, known incidents). Reads (PR, diff stat, comments, thread state) are not outward items; every write is one (§9). Credentials are only what the host procedure names (env-var names for Bitbucket, gh's own login for GitHub); never a value.
- **Route.** `route: skill`: invoke that skill as EP-pr says. `route: rest`: the host procedure. A route with no EP-pr, a `pr_host` with no host procedure, or a write the host procedure does not define: `X-DEP`; that item stops at the ship sheet and goes to Not done.
- **Branch base.** A new branch is cut after a fetch, from `origin/<pr_base>` of its repository, never from another branch; that commit is the repository's base SHA (§3). Before the push of a new branch: `git merge-base HEAD origin/<pr_base>` equals the base SHA and `git log origin/<pr_base>..HEAD` lists only this run's commits. Before a push to an existing PR branch (pr-feedback): after a fetch, `origin/<branch>` still equals the PR head recorded at the start (`repos.<key>.anchor`), and `git log origin/<branch>..HEAD` lists only this run's commits. A mismatch stops before the push and is reported.
- **Create.** Never create before listing the open PRs of the source branch; one found is reused and recorded, not duplicated. After the create, read the PR back and print destination branch, source branch, source commit and base SHA; destination must equal `pr_base`, source commit must equal HEAD. A mismatch stops and is reported; the PR is never edited, declined or recreated on one's own.
- **Errors.** Every non-2xx: record the status and the body's shape (keys and the error message, no values of other fields), stop and report; never retry blindly. A timeout or 5xx on a write may have created the object: read or list it first, and retry only when the read shows it absent.

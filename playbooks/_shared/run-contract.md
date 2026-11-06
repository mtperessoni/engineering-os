# Run contract

The one text every v0 playbook reads at S0, before its step 1. It defines what the four playbooks share; a playbook's own steps say where each part runs and add only what is theirs. Rules are cited by ID ([R-...]) and never restated. Formats come from the playbook standard, `$EOS_CORE/docs/standards/playbook-authoring/` (cited below as "the standard"). In the installed skill this file is `shared/run-contract.md`; in Core it is `$EOS_CORE/playbooks/_shared/run-contract.md`.

## 1. Paths

- `$EOS_CORE` is the Core checkout (`$env:EOS_CORE` in PowerShell). Every Core file is named `$EOS_CORE/...`.
- `<Vault>` is the parent of the `projects/` and `runs/` folders in the scope lines which-lite prints (`scope: <Vault>/projects/<id>/`, `scope: <Vault>/runs/<id>/`). Every project file is `<Vault>/projects/<id>/...`: `project.yaml`, the maps (`environment.md`, `conventions.md`) and `extensions/<playbook>/`.
- `<run>` is this run's folder (§4). Every artifact a playbook names by a bare path (`intake.md`, `plan.md`, `evidence/`, `verification/`, `ship/`, `report.md`, `state.md`) lives under `<run>`.
- Only two artifacts live in a repository: reproduction specs in the folder the `repro` binding names (git-ignored, copied to `<run>/evidence/`) and a size-L plan in `changes/NNN-<slug>/` ([R-DEL-05]).

## 2. Bindings

- **Repository key.** The `repos.<key>` of `project.yaml` whose `remote` matches the PR's repository (PR playbooks), or each repository the context map, impact map or attribution names; before either exists, the `repo:` line which-lite printed. Each key gets a `repos:` line in `state.md`.
- **Value per repository.** A binding is either one value or a map by repository key; for a repository, use `bindings.<name>.<key>`. A key the map lacks is a missing value (§8).
- **Kinds.** `skill: <name>`: invoke that skill. `recipe: "<map>, <section>"`: follow that section of the project's map, step by step. `cmd: <command>`: run it, output to a file ([R-TEST-04]); when `<command>` names another binding (`cmd: test_cmd`), run that binding's value for the same repository. `kind: none`: nothing is bound; the playbook's own method applies. A team skill wins over any generic one.
- **Adapter.** A binding with `adapter: <path>` is used only as `<Vault>/` + that path says: what to pass, which of the skill's own approvals, retries and runners to skip, how its verdicts map to `confirmed` or `probable`, and the cases it must not be used for. The adapter wins over the skill's own text; it never removes a gate of the playbook.
- **Check commands.** `test_cmd`, `lint_cmd`, `typecheck_cmd` and `full_suite` are commands per repository. Their placeholders (`<path>`, `<files>`, `<lib>`, `<checkout>`) are filled from the approved file list and the worktree in use; a check without a binding for the repository is not run and is listed as such (§3).
- A playbook step names bindings, never commands; it never invents a command the bindings do not give.

## 3. Baseline

Once per repository and base SHA, before the first edit of that repository; the playbook names the step and the base SHA.

1. **Base SHA**: the commit the work starts from (`origin/<pr_base>` at the branch cut, the PR head for pr-feedback, the merge base for pr-review). Record it in that repository's `repos:` line.
2. **Reuse**: a Baseline row in `state.md` for the same repository and SHA whose file exists is reused; nothing reruns.
3. **Run**, in a detached worktree at the base SHA made by the project's detached-worktree recipe, never in the tree being edited: the full suite first, then, once the approved plan lists the files, the related checks of those files (their tests with `test_cmd`, then `lint_cmd`, `typecheck_cmd` and a build binding when bound), added to the same baseline row before the first edit. A baseline started before the plan exists has its full-suite part only; the related part is not a reuse case (step 2) until it ran. The full suite is (the `full_suite` binding, else `test_cmd` over the whole repository) started in the background ([R-OPS-02]). pr-review runs the related tests only. Output to `<run>/evidence/baseline-<repo>-<sha>.txt` (first 12 hex digits), via the token proxy's passthrough ([R-TOOL-01]).
4. **Record** a Baseline row (repository, SHA, file, failing test and check IDs, status `running` or `done`) and the background PID in `state.md`.
5. **Use**: a predicate "failures in the baseline" holds when every failing ID at HEAD appears in the baseline row of that repository. A baseline still `running` makes the gate wait; a missing baseline fails it. An unbound check is listed as not run in the report, never replaced by a guess.

## 4. Run state

- **Folder**: `<run>` = `<Vault>/runs/<id>/<YYYY-MM-DD>-<playbook>-<subject>-r<N>/`. Subject: the ticket key, else a slug of the title (bug-resolution, feature-development); `pr-<repo>-<n>` (pr-review, pr-feedback). `N` is 1 plus the number of earlier folders of the same playbook and subject, on any date, so a second round never reuses a folder and nothing is overwritten.
- **Re-entry**: before creating, look for `<Vault>/runs/<id>/*-<playbook>-<subject>-r*/state.md`. One not `done`: read it, then the Side effects table, and resume at its `next:` (the standard's branching-and-exceptions.md §5). Only `done` runs: start a new run (the next `N`) with `previous:` set to the newest. The run state and git win over recollection.
- **Create** `state.md` from `shared/state.md`; line 1 is written once. No secrets or personal data (§4a).

### 4a. Redaction at capture (EV-02)
Applies to everything written under `<run>` and to every drafted body: ticket text, PR descriptions and comments, logs, network excerpts, code quoted as evidence.
- **Secrets**: tokens, keys, passwords, connection strings, cookies, `Authorization` headers, and any value of a variable or field whose name says secret, token, key or password. Replace the value with `<redacted:kind>`; keep the name. A finding about a hard-coded secret quotes the file and line, never the value.
- **Personal data**: e-mail addresses, phone numbers, end-user names and identifiers. People fields of the tracker or PR host (reporter, assignee, author, avatars) are dropped, except what a later step needs (reviewer handles for a re-request), kept in `state.md` only.
- **Network excerpts**: status, method, path pattern and body shape (keys, counts), never field values.
- The project may add names to redact in `<Vault>/projects/<id>/extensions/<playbook>/redaction.md`; read it when it exists.
- Raw responses of the tracker or the PR host are never saved; save the redacted extract.
- **Keep current**: `next:` after every step; one Steps row per step; one Gates row per gate evaluation (GT-07); every owner answer verbatim with its sheet and item number in Answers (GT-04); one Evidence row per record; every background PID in Processes, removed when stopped ([R-OPS-01]).
- **Side effects**: one row per commit, push, PR, comment, reply, resolve, re-request or upload, with the host's id, written right after the action. Before any such action, read the table: a row for the same action and target means it is done, and it is never repeated. An action whose result is unknown (timeout, a non-2xx) is checked by a read of the target before any retry.

## 5. Gates

Each gate is one line, in the standard's types (gates-and-evidence.md §1-§2):

`G<id> · <check | evidence | human> · pass: <predicate over evidence and state.md> · on fail: <step, exit or Finish> · record: <evidence ID and file>`

Each evaluation writes its Gates row. A human gate passes only on the owner's answer in this session (GT-03); an item left open blocks only the steps that depend on it. Every playbook ends with these two, in order:

- `G-DOD · evidence · pass: every DOD-n of the playbook has an evidence ID in state.md, and H-1 to H-5 of gates-and-evidence.md §3 hold · on fail: complete the item, or list it under Not done with outcome partial · record: E-G-DOD, the DoD table in report.md`
- `G-LEARN · evidence · pass: the Learning section of state.md holds at most 3 candidates or one row "nothing worth keeping: <reason>" ([R-LEARN-01]), and every gate fail, exit and deviation of this run as playbook feedback · on fail: complete it · record: E-G-LEARN`

`report.md` is written between them; its DoD status is the G-DOD table, each item with its evidence ID.

## 6. Progress line

The line of gates-and-evidence.md §3, verbatim, after a subject prefix ([R-PROG-01]):

`<subject> · <phase or gate> · done <n>/<m> · left <what remains, one line> · ETA <min> (estimate <min>) · spend <tokens | min>`

- `spend` is tokens when the harness reports usage, else elapsed minutes since `started:`, labelled `min elapsed`; never estimated.
- Printed at S0 after intake (the first print adds goal, route, estimate and the defaults taken), at every gate, every slice end and every phase end, and written to `progress:` and `elapsed_min:` in `state.md`.
- `stop_at_min` = 1.5 × the approved estimate, written when the go-ahead passes (pr-review: at the scope line). An `elapsed_min` at or past it is `X-BUDGET`: stop and report, even mid-slice ([R-DEL-02]).

## 7. Review

One read-only reviewer subagent ([R-AGT-01], [R-AGT-02], [R-AGT-03]) briefed with the project's EP-review prompt the playbook names, over the combined diff of every repository of the run (base SHA to HEAD each) and the approved acceptance items. It reads and reports; it never edits, posts or approves. Its findings are `probable` until this session checks them (EV-04). Critical and High are fixed under the playbook's fix step and rechecked against the fix diff only; Medium and Low ride along or go to Not done. Say `review: N/5` each round and write a Review row. Stop and ask the owner when a round has more Critical plus High than the one before, or when a Critical or High is open at 5/5 ([R-REV-01]). pr-review is itself the review; this section does not apply to it.

## 8. Missing information

- **Before the go-ahead**: never stop to ask. Take a default, list it on the sheet's "Defaults taken" line, where the owner corrects it; claims that rest on it are `probable`. A step that says "stop" still stops.
- **After the go-ahead**: `X-INFO` (branching-and-exceptions.md §4): ask once, at most 5 questions each with a proposed default, record the answer verbatim, and meanwhile run only steps that do not depend on it.

## 9. Outward items

Nothing leaves the machine before the owner's answer in this session ([R-OUT-01], GT-03).

- **One item per repository and per action**: a push, a PR, a ticket comment, each reply, each resolve, a re-request, a verdict. Answers: A yes, B yes with edits, C no; C goes to Next.
- **Group line**: the sheet may offer one explicit line ("2.* A as drafted") naming the items it covers; its answer is an answer to each. No other grouping.
- **Final body seen**: every body is rendered to a file under `<run>/ship/` and shown in full on the sheet. A B answer re-renders the edited body, shows it, and waits for a new yes; an unseen body is never posted.
- **After each action**: write its Side effects row (§4), then re-read what the host or tracker stored and compare it with the rendered file.

## 10. PR host

- **Procedure.** Before the first PR-host call of a run, read the host procedure `shared/host-<pr_host>.md` and the project's EP-pr, `<Vault>/` + the `pr_api.ep` binding. The host procedure gives endpoints, payloads and traps; EP-pr gives the project's delta (route and base per repository, known incidents). Reads (PR, diff stat, comments, thread state) are not outward items; every write is one (§9).
- **Route.** `route: skill`: invoke that skill as EP-pr says. `route: rest`: the host procedure. A route with no EP-pr, a `pr_host` with no host procedure, or a write the host procedure does not define: `X-DEP`; that item stops at the ship sheet and goes to Not done.
- **Branch base.** A new branch is cut after a fetch, from `origin/<pr_base>` of its repository, never from another branch; that commit is the repository's base SHA (§3). Before the push of a new branch: `git merge-base HEAD origin/<pr_base>` equals the base SHA and `git log origin/<pr_base>..HEAD` lists only this run's commits. Before a push to an existing PR branch (pr-feedback): after a fetch, `origin/<branch>` still equals the PR head recorded at the start, and `git log origin/<branch>..HEAD` lists only this run's commits. A mismatch stops before the push and is reported.
- **Create.** Never create before listing the open PRs of the source branch; one found is reused and recorded, not duplicated. After the create, read the PR back and print destination branch, source branch, source commit and base SHA; destination must equal `pr_base`, source commit must equal HEAD. A mismatch stops and is reported; the PR is never edited, declined or recreated on one's own.
- **Errors.** Every non-2xx: record the status and the body's shape (keys and the error message, no values of other fields), stop and report; never retry blindly. A timeout or 5xx on a write may have created the object: read or list it first, and retry only when the read shows it absent.

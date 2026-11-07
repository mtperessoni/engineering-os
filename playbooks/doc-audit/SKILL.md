---
name: doc-audit
description: >-
  Use when the owner asks to audit, check or clean up documentation, rules or skill bundles: "audit the docs", "run a doc audit on Core", "check the playbooks for orphan references and dead links", "are the rules still true?", "faz uma auditoria da documentação", "os docs estão desatualizados, revisa tudo". It runs the mechanical checker over the chosen scope (default: the whole Core), reads the flagged and process-defining documents against eleven judgment checks, and hands the owner one findings sheet; it changes a document only for the items the owner answered, each as the smallest fix, then rechecks. Do not use when the subject is a teammate's pull request or a code diff (pr-review), review comments on the owner's own PR (pr-feedback), a defect (bug-resolution) or new behaviour (feature-development).
compatibility: "Needs a shell, git and Node; works offline; no tracker and no PR host."
metadata:
  eos-kind: "playbook"
  eos-version: "0.4.3"
  eos-maturity: "draft"
  eos-origin: "Docs and skill-bundle audits of Core, 2026-11-06 (plan 002): 78 documents read by hand, 12 cross-cutting findings (copied facts, stale conditionals, unreachable records, IDs Core cannot resolve), 20 of 22 mechanical checks without a tool, and pointers and read-when lines checked only by reading. v0.4: labelled facts on the sheet, process-only pass."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: ""
  eos-review-by: "2027-05-06"
---

# doc-audit

Audit a set of documents (rules, docs, playbooks and their bundled files) and hand the owner one findings sheet: what is broken, stale, duplicated or unclear, with `file:line` evidence and a proposed smallest fix per item. Nothing is edited until the owner answers an item; then only that item is fixed and the checker runs again.

The checker runs first over everything; a reading is spent only on the documents it flagged and on those that define a process; the owner decides each fix.

Rules are cited by ID and never restated. "Contract §n" is a section of `shared/run-contract.md`.

**Run folder** (`<run>`, contract §4): the run state as the contract defines it; `evidence/` holds `p1.jsonl` (the checker's findings), `judgment.jsonl` (the reading's findings, same shape) and `p5.jsonl` (the recheck); `intake.md` holds the scope as read; `sheets/findings.md`, its summary and `report.md` are the only Markdown the owner reads (contract §4, Layout).

**Never** (the rule's enforcer is its `rules/index.md` row; a check named here adds to it):
- change a file without an item answered A, B or D ([R-SCOPE-03] · `checks.mjs files` at DOD-3);
- invent a part only the owner can name ([R-SCOPE-03]);
- print, copy or quote a registered term's value (step 5; the term check inside `check.mjs`, tracked files only);
- push, post or publish ([R-OUT-01]), or commit without the sheet's commit choice (this playbook's own, step 11);
- edit a generated file ([R-SSOT-01]), or do what [R-GIT-01] forbids.

**Done means:** G-DOD passes over DOD-1 to DOD-5 at Finish (step 13).

**Owner supplies:** the scope (or the default), and the answers on the findings sheet (G3.1).

## S0 Scope and project

0. Read `shared/run-contract.md` first; the steps below add only what is specific to auditing documents, and name a part of the contract kept in another file at the step that needs it.
1. **Project.** Resolve it as contract §1 says. Auditing Core itself (the session's folder is the Core checkout) is the common case: Core is no project, so the resolver's exit 1 there is expected and is not a stop. The run id is then `core`, and `<Vault>` is the Vault location the resolver reads (its `vault:` line, else `$EOS_VAULT`, else `$EOS_CORE/local/vault.path`). Any other exit 1 or 2 stops ([R-PROJ-01]).
2. **Run state** (contract §4): subject = a slug of the scope (`core`, `rules`, `docs`, `playbooks`, `pr-review-bundle`, ...). Resume an open run at its `next:`.
3. **Scope.** Take it from the request, else the default:

    | The owner says | Scope |
    |---|---|
    | nothing specific, "Core", "everything" | `rules/`, `docs/` (without `docs/archive/`), `playbooks/`, `README.md` (the checker's default) |
    | "the docs", "the rules", "the playbooks" | that folder |
    | a skill or playbook name | its bundle folder, with `playbooks/_shared/` for the pointer checks |
    | a file or folder path | that path |
    | a project's documents | the active project's repositories or `<Vault>/projects/<id>/` only; another project's needs the owner's request made in that project ([R-PROJ-01]) |

    Out of scope unless named: `docs/archive/`, change records under `changes/`, generated files (fix their source instead, [R-SSOT-01]). A path outside the active project's scope lines is not audited: it goes on the scope line as out of scope with the reason.
4. **Scope line.** Write `intake.md` (contract §4, Layout): one summary line, then the scope's paths as asked or defaulted and the document count. Append the `evidence` line `E-S0` with the scope's paths, the document count, the estimate with its drivers and the `checks.mjs budget` output, so the scope line and the report cite one estimate under one ID. Print the goal, the scope, what is out of scope, the estimate and the defaults taken as the first progress line (contract §6), each fact labelled; read `shared/estimating.md` before writing the estimate. Starting values until field runs recalibrate them: about 1 minute per document for the mechanical triage and about 4 per document read in P2, plus the fixes the sheet estimates. The request is the owner's request for a read-only audit ([R-SCOPE-01]): P1 to P3 edit nothing, and the sheet's answers are the yes for each fix.

## P1 Mechanical pass (G1.1)

5. **Run the checker** over the scope, output to a file ([R-OPS-02]):
    `node "$EOS_CORE/tools/doc-audit/check.mjs" --root <tree root> --out <run>/evidence/p1.jsonl <paths>`
    Record the exact command line, as run, in `evidence/p1-command.txt`, which E-P1 cites. Keep only its one-line summary in context and read the findings by check. `--list-checks` prints the catalogue (check, audit ID, severity, pass condition); it is the canonical list, so it is not repeated here. The term check runs inside it, covers tracked files only, and never prints a value; the sheet says it covers tracked files only. The term list lives in `<Vault>/local/terms.txt` (its value column is what the check matches); its values are never printed, copied or quoted. When the checker reports the term check `skipped` (the audited tree has no term-check hook), the sheet records it as `not run: <the reason>` under Not checked, never as "ran" or "skipped" alone. Also run the term list over the working tree's changed files (`git diff --name-only HEAD` plus `git ls-files --others --exclude-standard`, kept to the scope) with `git grep --no-index -l -i -w -F -f <the list's value column, in a temporary file removed after> -- <those files>`, which prints file names only; each file it names is a `term` error finding. The sheet and report never copy a registered term, a project id from that check, or the text of a machine path. Exit 2 is a usage error: fix the call. A term check that failed closed (stale or missing list) is an item on the sheet; never work around it.
6. **Triage** every error and warn finding as `true`, `false positive` (an example line, a quoted placeholder, a path the checker cannot see) or `intended` (with the reason). A false positive becomes a sheet item proposing an allowlist row, never a silent skip, because the next run would report it again. Append one `evidence` ledger line `E-P1` with the counts by check and by triage label.
    `G1.1 · check · pass: evidence/p1.jsonl ends with its summary line and every error and warn finding has a triage label · on fail: step 5 for a missing or cut file, step 6 for a label · record: E-P1, evidence/p1.jsonl`

## P2 Judgment pass (G2.1)

7. **Choose the documents**: every document with a P1 finding marked `true`, every document that defines a process (ordered steps, a gate or a cadence: each SKILL.md, a standard's procedure, a governance flow), and every document the owner named. The rest are listed on the sheet as "mechanical only". Over about 40 documents: read the process documents and those with error findings first, and list what was not reached under Not checked.
8. **Read and judge.** Read `references/judgment-checklist.md` before the first document; it holds the eleven checks with their pass conditions, the process-clarity elements and the scoring rule. Read each chosen document in full. Each failed check is one line in `evidence/judgment.jsonl` with the checker's shape (`check` is the J-ID, plus `file`, `line`, `severity`, `message`), quoting the `file:line` that proves it; a document with no failure gets one line with check `clean`. A claim that depends on another document names both locations. With a large scope, heavy reading may go to read-only subagents, at most 2 at a time, each with at most 5 paths and the checklist, returning JSONL lines only ([R-AGT-01], [R-AGT-02]); their findings stay `probable` until you check the quoted line.
    `G2.1 · evidence · pass: every chosen document has at least one line in evidence/judgment.jsonl, and every failure quotes a file:line that exists · on fail: step 8 for that document · record: E-P2, evidence/judgment.jsonl`

## P3 Findings sheet (G3.1)

The sheet stands alone: each item says what is wrong, where, what the fix is and what it touches.

9. **Group findings into items**: one item per fix, not per finding (24 links to one moved file are one item). Order: High, then Medium, then Low, as the checklist's priority table defines them. For each item: the findings with their evidence, the proposed smallest fix ([R-DEL-03]) worded so it could be applied as written, the files it touches, its estimate, and its class: a change to a rule or standard shows today vs proposed ([R-DEL-06]); a safety net (guardrails, alarms, rollback switches, tenant configuration) names [R-SAFE-01]. Read `references/fix-patterns.md` before proposing the first fix: it holds the usual smallest fix per check.
    - **Coverage.** Every failure line of `evidence/judgment.jsonl` maps to one item, or to a row of the sheet's "No fix" list that says `no fix: <reason>` (a gap only the owner can word, a finding already covered by another item). A failure on neither never reaches the owner, who decides from the sheet alone. Count before printing: failures = findings on items + No-fix rows.
    - **Never invent the missing part.** A proposed fix states only what the documents already hold. A missing failure path, owner, channel or policy that no document names becomes a No-fix row ("no fix: only the owner can name it"), never a fix that writes one in; when another document of the scope names it, the fix cites that `file:line`.
10. **Write the sheet.** Read `shared/sheets.md` (contract §5a, §7) first. Fill `assets/findings-sheet.md` into `sheets/findings.md`; `references/example-findings-sheet.md` shows a filled one, read it before the first sheet of a session. It carries the per-document table with scores, the items, the No-fix rows, "mechanical only", Not checked, and Defaults taken, and ends with numbered choices (contract §7). Every Facts line, each Defaults sub-line, every item's findings line, every No-fix row and every Not checked line ends with its label (contract §7, Labels), which cites an evidence ID, never a file path: a checker finding is `confirmed` with E-P1, a reading is `probable` until the quoted line is checked. The sheet's choices include whether to commit the fixes (the commit choice of the template), because an uncommitted fix is a default the owner should see; it recommends leaving them uncommitted unless the owner's request asked for a commit, so a standing "take the recommended option" never commits. Append `E-G3.1-outward` (contract §5a) and run the label check of contract §7 on `sheets/findings.md` (`E-G3.1-labels`); fix every line it prints. Print it, summarise it to the owner in the owner's language in two or three lines from `shared/final-message.md` (a labelled headline, the sheet's item numbers, the choices last; label-checked like the sheet), set `status: waiting-human` and `next: P4`, and stop.
    `G3.1 · human · pass: the owner answered the items, each A, B, C or D · on fail: an unanswered item stays open, is never fixed and goes to the report · record: E-G3.1, the answer lines`

## P4 Fixes, answered items only

11. **Fix each item answered A or B**, in sheet order, as the smallest change that closes it ([R-DEL-03]); B uses the owner's wording. Before the first fix, write the files of the items answered A or B, and `tools/doc-audit/allow.tsv` when an item is answered D, to `<run>/approved-files.txt` (contract §2c), as paths from the tree root. Then write `git -C <tree root> rev-parse HEAD` to `evidence/p4-head-before.txt`, and the paths already changed to `evidence/p4-dirty-before.txt`: `git -C <tree root> diff --relative --name-only HEAD` plus `git -C <tree root> ls-files --others --exclude-standard`. Item D adds the allowlist row (check, file, message text, separated by tabs) to `tools/doc-audit/allow.tsv` in the audited tree. Item C changes nothing. Each fix appends a `step` line with the item and the files it changed.
    - Change only what the item names ([R-SCOPE-03]); a new problem found while fixing becomes a new item on a follow-up sheet, not part of this fix.
    - A rule or standard changes only with the today vs proposed the owner accepted ([R-DEL-06]); a safety net only on an explicit yes to that item ([R-SAFE-01]).
    - Edit Markdown directly ([R-EDIT-01]). Never edit a generated file; fix its source ([R-SSOT-01]).
    - In a shared tree: no stash, reset, checkout, restore or amend ([R-GIT-01]). Commit only on the sheet's commit choice or the owner's request, with the message in a file; otherwise the fixes stay uncommitted, citing that answer line.
    - Nothing is pushed, posted or published ([R-OUT-01]).
    - Answered items beyond one slice (about 30 files or 2 hours, [R-DEL-01]): cut them into slices on the sheet and stop at each slice end ([R-DEL-02]).

## P5 Recheck (G5.1)

12. **Rerun the checker** with the same scope into `evidence/p5.jsonl`, and compare it with `p1.jsonl` by check, file and message: the findings of every fixed item are gone, and no touched file has a new error finding. Re-apply the judgment check of each fixed judgment item to the changed lines only. When the fix touched a script or its tests, run the tests of the touched files ([R-TEST-02]).
    `G5.1 · check · pass: every fixed item's findings are absent from evidence/p5.jsonl and no touched file has a new error finding · on fail: P4 for that item, at most twice, then X-REPEAT (shared/exceptions.md) · record: E-G5.1, evidence/p5.jsonl`

## Finish

13. Read `shared/dod.md` and run it, with these items before H-1 to H-5:
    - DOD-1: G1.1 passed over the whole scope.
    - DOD-2: G2.1 passed, or the documents not reached are under Not checked.
    - DOD-3: no file changed without an item answered A, B or D. With no item answered A, B or D, DOD-3 is `n/a: nothing fixed`, citing E-G3.1. Otherwise write the paths that `git -C <tree root> diff --relative --name-only <the SHA in evidence/p4-head-before.txt>` and `git -C <tree root> ls-files --others --exclude-standard` list now, minus those in `evidence/p4-dirty-before.txt`, to `evidence/p4-changed.txt`, and run `node "$EOS_CORE/tools/run-state/checks.mjs" files --approved <run>/approved-files.txt --changed <run>/evidence/p4-changed.txt` into `evidence/`; DOD-3 cites that output. In a shared tree, a path outside the list that another session changed is named in the report as such, with the `git log` or status line that shows it.
    - DOD-4: G5.1 passed for every fixed item.
    - DOD-5: no registered term, project id from the term check, or machine path text in the sheet or the report.

    `report.md`: counts by check before and after, items fixed, left open, answered C and allowlisted, the No-fix rows, the per-document scores, what was not checked, time and spend.

    **Closing message**: labelled per contract §7 in every factual claim: each count, each finding, each fix and the recheck result, each sub-bullet on its own (a parent's label does not cover its children). A finding keeps its record's label (a reading stays `probable` unless its quoted line was checked), and a finding the message names is on the sheet as an item or a No-fix row. The label is last on its line and its record holds the stated value: the time is the last budget evidence line's value and cites that line, each count as the sheet or `p5.jsonl` states it. The message repeats the Defaults taken line itself (`none` when none), not a pointer. It is written from `shared/final-message.md`: the opening status sentence ("the audit is finished: 4 items fixed, left uncommitted") is a fact line with its label, and a parent line ending in ":" that states a count or a state carries its label before the colon is dropped, last on the line. Run the label check of contract §7 on it before printing (`E-S13-labels`). It ends on the numbered choices, keeping the sheet's item numbers when it repeats them (contract §7), with a commit choice while fixes are uncommitted.

## Progress line

Contract §6, with the scope slug as subject: at the points §6 names, every slice end of P4 included, once per message ([R-PROG-01]).

## Exits

- **Scope outside the active project**: not audited; listed on the scope line ([R-PROJ-01]).
- **Checker cannot run** (Node missing, a crash): `X-DEP` (`shared/exceptions.md`); G1.1 records `not run`, P2 reads every document in scope, and the sheet says the mechanical pass did not run.
- **Term list stale or missing**: a sheet item asking the owner to re-derive it; no fix is committed until the term check passes.
- **Scope too large for one session**: P2 on the process documents and those with error findings; the rest under Not checked, with an estimate for a follow-up run.
- **Budget or context**: `X-BUDGET` (contract §6, `shared/exceptions.md`); P4 stops even mid-item, and the report lists what was fixed and what is left ([R-DEL-02]).

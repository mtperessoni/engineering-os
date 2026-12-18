# doc-audit method

Read when: a Know-how line of `SKILL.md` names one of these sections. Each section is what one phase leaves and how, as a default; the gate lines are the pass conditions the ledger records (`shared/gates.md` §5).

## 1. Scope

- **Project.** Resolve it as contract §1 says. Auditing Core itself, the run id is `core`, and `<Vault>` is the Vault location the resolver reads (its `vault:` line, else `$EOS_VAULT`, else `$EOS_CORE/local/vault.path`). Any other exit 1 or 2 stops ([R-PROJ-01]).
- **Run state** (contract §4): subject a slug of the scope (`core`, `rules`, `docs`, `playbooks`, `pr-review-bundle`, ...). Resume an open run at its `next:`.
- **Scope.** From the request, else the default:

    | The owner says | Scope |
    |---|---|
    | nothing specific, "Core", "everything" | `rules/`, `docs/` (without `docs/archive/`), `playbooks/`, `README.md` (the checker's default) |
    | "the docs", "the rules", "the playbooks" | that folder |
    | a skill or playbook name | its bundle folder, with `playbooks/_shared/` for the pointer checks |
    | a file or folder path | that path |
    | a project's documents | the active project's repositories or its roots (`<knowledge>`, `<method>`, `<artifacts>`) only; another project's needs the owner's request made in that project ([R-PROJ-01]) |

    Out of scope unless named: `docs/archive/`, change records under `changes/`, generated files (fix their source instead, [R-SSOT-01]). A path outside the active project's scope lines goes on the scope line as out of scope with the reason.
- **Scope line.** `intake.md` (contract §4, Layout): one summary line, then the scope's paths and the document count. The `evidence` line `E-S0` holds the scope's paths, the document count, the estimate with its drivers and the `checks.mjs budget` output, so the scope line and the report cite one estimate under one ID. The first progress line (contract §6) gives the goal, the scope, what is out of scope, the estimate and the defaults taken, each fact labelled. Starting values until field runs recalibrate them: about 1 minute per document for the mechanical triage and about 4 per document read in P2, plus the fixes the sheet estimates.

## 2. Mechanical pass

- **Run folder** (contract §4): `evidence/p1.jsonl` (the checker's findings), `evidence/judgment.jsonl` (the reading's, same shape, §3) and `evidence/p5.jsonl` (the recheck, §5); `intake.md`, the scope as read (§1). The owner reads only `sheets/findings.md`, its summary and `report.md`.
- **The checker** over the scope, output to a file ([R-OPS-02]): `node "$EOS_CORE/tools/doc-audit/check.mjs" --root <tree root> --out <run>/evidence/p1.jsonl <paths>`. The exact command line goes to `evidence/p1-command.txt`, which E-P1 cites. Keep only its one-line summary in context and read the findings by check; `--list-checks` prints the catalogue (check, audit ID, severity, pass condition). Exit 2 is a usage error: fix the call.
- **Term check.** It runs inside the checker over tracked files, against the value column of `<Vault>/local/terms.txt`. Reported `skipped` (the audited tree has no term-check hook), the sheet records `not run: <the reason>` under Not checked. Failed closed (a stale or missing list), it is an item on the sheet, not something to work around.
- **Working-tree term check**, for the files the checker cannot see: the scope's changed and untracked files (`git diff --name-only HEAD` plus `git ls-files --others --exclude-standard`), searched with `git grep --no-index -l -i -w -F -f <the value column, in a temporary file removed after> -- <those files>`, which prints file names only; each file it names is a `term` error finding.
- **Triage** every error and warn finding as `true`, `false positive` (an example line, a quoted placeholder, a path the checker cannot see) or `intended` (with the reason). One `evidence` line `E-P1` holds the counts by check and by triage label.

**G1.1 (check).** Passes when `evidence/p1.jsonl` ends with its summary line and every error and warn finding has a triage label. Graded by the checker's summary line and the run's triage. On a fail, rerun the checker for a missing or cut file, or triage the finding left unlabelled. Record: `E-P1`, `evidence/p1.jsonl`.

## 3. Judgment pass

- **Which documents**: every document with a P1 finding marked `true`, every document that defines a process (ordered steps, a gate or a cadence: each SKILL.md, a standard's procedure, a governance flow), and every document the owner named. The rest are listed on the sheet as "mechanical only".
- **Read and judge** each chosen document in full against `references/judgment-checklist.md`. Each failed check is one line in `evidence/judgment.jsonl` with the checker's shape (`check` is the J-ID, plus `file`, `line`, `severity`, `message`), quoting the `file:line` that proves it; a document with no failure gets one line with check `clean`. A claim that depends on another document names both locations.
- **Reading at scale.** A large scope may go to read-only reader subagents with the checklist; by default `eos-reviewer`, up to the project's `overrides:` width ([working-defaults §3](../../../docs/standards/working-defaults.md)), returning JSONL lines only, because a JSONL return merges without rereading.
- **Confirmation.** Before the sheet, each failure of severity `error` goes to a reader that is not its author, because an author grades its own findings kindly: by default one `eos-reviewer` in a fresh context, given only those failures, their quoted lines and the checklist. A refuted one is dropped; an undecided one stays `probable`.

**G2.1 (evidence).** Passes when every chosen document has at least one line in `evidence/judgment.jsonl` and every failure quotes a `file:line` that exists. Graded by the run's reading of `evidence/judgment.jsonl`. On a fail, read and judge that document again. Record: `E-P2`, `evidence/judgment.jsonl`.

## 4. Findings sheet

The sheet stands alone: each item says what is wrong, where, what the fix is and what it touches.

- **Items**: one per fix, not per finding (24 links to one moved file are one item), ordered High, Medium, Low as the checklist's priority table defines them. Each item holds its findings with their evidence, the proposed smallest fix worded so it could be applied as written, the files it touches, its estimate, and its class: a change to a rule or standard shows today vs proposed ([R-DEL-06]); a safety net names [R-SAFE-01].
- **Coverage.** Every failure line of `evidence/judgment.jsonl` maps to one item, or to a row of the sheet's "No fix" list that says `no fix: <reason>` (a part only the owner can name; a finding already covered by another item). A failure on neither never reaches the owner, who decides from the sheet alone. Count before printing: failures = findings on items + No-fix rows.
- A proposed fix states only what the documents already hold; when another document of the scope names the missing part, the fix cites that `file:line`.
- **The sheet.** `assets/findings-sheet.md` filled into `sheets/findings.md`. Every fact line ends with its label (contract §7, Labels), which cites an evidence ID, never a file path: a checker finding is confirmed with E-P1, a reading is probable until the quoted line is checked. The commit choice is the template's. The waiting G3.1 line is the snapshot `E-G3.1-snap` (contract §6a), appended with `--check sheets/findings.md`, which runs the render and label checks of contract §7 in that call; fix every line it prints. Print the sheet, summarise it from `shared/final-message.md` (by default two or three lines, the choices last), set `status: waiting-human` and `next: P4`.

**G3.1 (human).** Passes when the owner answered each item A, B, C or D. Graded by the owner's answers. On a fail, an unanswered item stays open, is never fixed and goes to the report. Record: `E-G3.1`, the answer lines.

## 5. Fixes and recheck

- **Fixes**, in sheet order, each the smallest change that closes its item; B uses the owner's wording. D adds the allowlist row (check, file, message text, separated by tabs) to `tools/doc-audit/allow.tsv` in the audited tree. C changes nothing.
- **Before the first fix**: the files of the items answered A or B, and `tools/doc-audit/allow.tsv` when an item is answered D, go to `<run>/approved-files.txt` (contract §2c) as paths from the tree root; `git -C <tree root> rev-parse HEAD` to `evidence/p4-head-before.txt`; the paths already changed then (`git -C <tree root> diff --relative --name-only HEAD` plus `git -C <tree root> ls-files --others --exclude-standard`) to `evidence/p4-dirty-before.txt`.
- Each fix appends a `step` line with the item and the files it changed. Before a commit, the scope check of §6 DOD-3 runs; a fix that touches a script or its tests gets the proof of SKILL.md Done when 4 first.
- **Recheck**: the checker with the same scope into `evidence/p5.jsonl`, compared with `p1.jsonl` by check, file and message; the judgment check of each fixed judgment item is applied again to the changed lines only.

**G5.1 (check).** Passes when no fixed item's findings remain in `evidence/p5.jsonl` and no touched file has a new error finding. Graded by the recheck's `evidence/p5.jsonl` against `p1.jsonl`. On a fail, fix that item again, at most twice, then `X-REPEAT` (`shared/exceptions.md`). Record: `E-G5.1`, `evidence/p5.jsonl`.

## 6. Finish

`shared/dod.md` with this playbook's items, the record of SKILL.md Done when (one batch, then `ledger.mjs close`):
- DOD-1: G1.1 passed over the whole scope.
- DOD-2: G2.1 passed, or the documents not reached are under Not checked.
- DOD-3: no file changed without an item answered A, B or D. With none so answered, `n/a: nothing fixed`, citing E-G3.1. Otherwise `node "$EOS_CORE/tools/run-state/checks.mjs" files --approved <run>/approved-files.txt --repo <tree root> --base <the SHA in evidence/p4-head-before.txt> --dirty-before <run>/evidence/p4-dirty-before.txt` into `evidence/`, which computes the changed set itself and leaves out the paths dirty before P4; DOD-3 cites that output. In a shared tree, a path outside the list that another session changed is named in the report as such, with the `git log` or status line that shows it.
- DOD-4: G5.1 passed for every fixed item, and Done when 4's proof for a fix that touched a script.
- DOD-5: Done when 5.

`report.md`: counts by check before and after, items fixed, left open, answered C and allowlisted, the No-fix rows, the per-document scores, what was not checked, time and spend.

**Closing message**, from `shared/final-message.md`, labelled as `shared/sheets.md` Labels says, with the label check of contract §7 before printing. A finding keeps its record's label, and a finding the message names is on the sheet as an item or a No-fix row. Its record holds each stated value: the time, when it states one, cites a snapshot a sheet cited (`shared/dod.md` §1), each count as the sheet or `p5.jsonl` states it. It points to the sheet's Defaults taken line instead of repeating it, and ends on the numbered choices, keeping the sheet's item numbers, with a commit choice while fixes are uncommitted.

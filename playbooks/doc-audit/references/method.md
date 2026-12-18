# doc-audit method

Read when: a Know-how line of `SKILL.md` names one of these sections. Each section is what one step of the Default flow leaves and how, as a default. The gate IDs the cockpit keys on are G3.1 (the sheet waits) and G5.1 (the recheck passes); every other record is yours.

## 1. Scope

- **Project.** Resolve it with `node "$EOS_CORE/tools/which-lite.mjs" --cwd <the session's folder> --locate`. Auditing Core itself, the run id is `core` and `<Vault>` is the Vault location the resolver reads (its `vault:` line, else `$EOS_VAULT`, else `$EOS_CORE/local/vault.path`). Any other exit 1 or 2 stops ([R-PROJ-01]).
- **Run:** `node "$EOS_CORE/tools/run-state/ledger.mjs" new doc-audit <subject>`, the subject a slug of the scope (`core`, `rules`, `docs`, `playbooks`, `pr-review-bundle`, ...); resume an open run at its `next:`. `intake.md` holds the scope as asked or defaulted.
- **Scope.** From the request, else the default:

    | The owner says | Scope |
    |---|---|
    | nothing specific, "Core", "everything" | `rules/`, `docs/` (without `docs/archive/`), `playbooks/`, `README.md` (the checker's default) |
    | "the docs", "the rules", "the playbooks" | that folder |
    | a skill or playbook name | its bundle folder, with `playbooks/_shared/` for the pointer checks |
    | a file or folder path | that path |
    | a project's documents | the active project's repositories or its roots (`<knowledge>`, `<method>`, `<artifacts>`) only; another project's needs the owner's request made in that project ([R-PROJ-01]) |

    Out of scope unless named: `docs/archive/`, change records under `changes/`, generated files (fix their source instead, [R-SSOT-01]). A path outside the active project's scope goes on the sheet as out of scope with the reason.

## 2. Mechanical pass

- **The checker** over the scope, output to a file ([R-OPS-02]): `node "$EOS_CORE/tools/doc-audit/check.mjs" --root <tree root> --out <run>/work/p1.jsonl <paths>`. Keep only its one-line summary in context and read the findings by check; `--list-checks` prints the catalogue. Exit 2 is a usage error: fix the call. A checker that cannot run is `X-DEP` (`shared/exceptions.md`): the sheet says `not run` and every document in scope is read.
- **Term check.** It runs inside the checker over tracked files, against the value column of `<Vault>/local/terms.txt`. Reported `skipped` (the audited tree has no term-check hook), the sheet records `not run: <the reason>` under Not checked. Failed closed (a stale or missing list), it is an item on the sheet, not something to work around.
- **Working-tree term check**, for the files the checker cannot see: the scope's changed and untracked files (`git diff --name-only HEAD` plus `git ls-files --others --exclude-standard`), searched with `git grep --no-index -l -i -w -F -f <the value column, in a temporary file removed after> -- <those files>`, which prints file names only; each file it names is a `term` error finding. No value is ever printed.
- **Triage** every error and warn finding as `true`, `false positive` (an example line, a quoted placeholder, a path the checker cannot see) or `intended` (with the reason).

## 3. Judgment pass

- **Which documents:** every document with a `true` finding, every document that defines a process (ordered steps, a gate or a cadence: each SKILL.md, a standard's procedure, a governance flow) and every document the owner named. The rest are listed on the sheet as "mechanical only". Over about 40 documents, the process documents and those with error findings first; the rest go under Not checked.
- **Read and judge** each chosen document in full against `references/judgment-checklist.md`. Each failed check is one line in `work/judgment.jsonl` (`check` the J-ID, plus `file`, `line`, `severity`, `message`), quoting the `file:line` that proves it; a document with no failure gets one `clean` line. A claim that depends on another document names both locations.
- **Reading at scale.** A large scope may go to read-only readers with the checklist, by default `eos-reviewer`, returning JSONL lines only. A finding from a reader, or one its author graded, stays `probable` until you check its quoted line.
- **Second reader.** Before the sheet, each failure of severity `error` goes to a reader that is not its author, by default one `eos-reviewer` in a fresh context, given only those failures, their quoted lines and the checklist. A refuted one is dropped; an undecided one stays `probable`.

## 4. Findings sheet

The sheet stands alone: each item says what is wrong, where, the fix and what it touches.

- **Items:** one per fix, not per finding (24 links to one moved file are one item), ordered High, Medium, Low by the checklist's priority table. Each holds its findings with their `file:line`, the smallest fix worded so it could be applied as written, the files it touches, and its class: a change to a rule or standard shows today vs proposed ([R-DEL-06]); a safety net names [R-SAFE-01]. A proposed fix states only what the documents already hold; when another document names the missing part, the fix cites that `file:line`.
- **Coverage.** Every failure of `work/judgment.jsonl` maps to one item or to a row of "No fix" (`no fix: <reason>`: a part only the owner can name, or a finding another item covers). Count before printing: failures = findings on items + No-fix rows.
- **The sheet.** `assets/findings-sheet.md` filled into `sheets/findings.md`, each fact ending with `(confirmed)` or `(probable)`: a checker finding is confirmed, a reading is probable until its quoted line is checked. In one batch, write the sheet as a `file` block with the waiting G3.1 gate (`--check sheets/findings.md` runs the render and label checks; fix every line it prints), print it with a two or three line summary (`shared/final-message.md`), set `status: waiting-human` and stop. A sheet over about 40 answered items is cut into slices with a stop at each end.

## 5. Fixes and recheck

- **Fixes**, in sheet order, each the smallest change that closes its item; B uses the owner's wording; D adds the allowlist row (check, file, message text, tab-separated) to `tools/doc-audit/allow.tsv` of the audited tree; C changes nothing. A new problem found while fixing goes to a follow-up sheet.
- **Before the first fix:** the paths of the items answered A, B or D (and `allow.tsv` for a D) go to `<run>/work/approved-files.txt`, `git -C <tree root> rev-parse HEAD` to `<run>/work/head-before.txt`, and the paths already changed then (`git -C <tree root> diff --relative --name-only HEAD` plus `git -C <tree root> ls-files --others --exclude-standard`) to `<run>/work/dirty-before.txt`, so another session's change is not taken for a fix.
- **Scope check** before each commit and at the end: `node "$EOS_CORE/tools/run-state/checks.mjs" files --approved <run>/work/approved-files.txt --repo <tree root> --base <the SHA in head-before.txt> --dirty-before <run>/work/dirty-before.txt` exits 0. A path outside the list that another session changed is named in the report as such. A fix that touches a script or its tests also gets the proof of `SKILL.md` Done when 4 first.
- **Recheck:** the checker with the same scope into `work/p5.jsonl`, compared with `p1.jsonl` by check, file and message; each fixed judgment item is rechecked on its changed lines. G5.1 passes when no fixed item's findings remain and no touched file has a new error finding; a fix that fails again twice stops at `X-REPEAT`.

## 6. Close

`report.md` (counts by check before and after, items fixed, left open, answered C or allowlisted, the No-fix rows, the per-document scores, what was not checked) and the final message from `shared/final-message.md`: each count as the sheet or the recheck states it, pointing to the sheet for the defaults taken and ending on the numbered choices with the sheet's item numbers, a commit choice among them while fixes are uncommitted. With `report.md` written in the run folder, the run closes with `node "$EOS_CORE/tools/run-state/ledger.mjs" close <run> done --final <file>` (`shared/review-contract.md` §2), and the records sync it prints.

[R-PROJ-01]: ../../../rules/core.md
[R-SAFE-01]: ../../../rules/core.md
[R-OPS-02]: ../../../rules/delivery.md

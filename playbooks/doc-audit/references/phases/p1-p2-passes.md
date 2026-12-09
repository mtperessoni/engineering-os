# P1 Mechanical pass and P2 Judgment pass (steps 5 to 8; G1.1, G2.1)

Read when any of steps 5 to 8 is next.

## P1 Mechanical pass (G1.1)

5. **Run the checker** over the scope, output to a file ([R-OPS-02]):
    `node "$EOS_CORE/tools/doc-audit/check.mjs" --root <tree root> --out <run>/evidence/p1.jsonl <paths>`
    Record the exact command line, as run, in `evidence/p1-command.txt`, which E-P1 cites. Keep only its one-line summary in context and read the findings by check; `--list-checks` prints the catalogue (check, audit ID, severity, pass condition), the canonical list. Exit 2 is a usage error: fix the call.
    - **Term check.** It runs inside the checker over tracked files, against the value column of `<Vault>/local/terms.txt`. Reported `skipped` (the audited tree has no term-check hook), the sheet records `not run: <the reason>` under Not checked. Failed closed (a stale or missing list), it is an item on the sheet, not something to work around.
    - **Working-tree term check**, for the files the checker cannot see: the scope's changed and untracked files (`git diff --name-only HEAD` plus `git ls-files --others --exclude-standard`), searched with `git grep --no-index -l -i -w -F -f <the value column, in a temporary file removed after> -- <those files>`, which prints file names only; each file it names is a `term` error finding.
6. **Triage** every error and warn finding as `true`, `false positive` (an example line, a quoted placeholder, a path the checker cannot see) or `intended` (with the reason); a false positive becomes a sheet item (SKILL.md Gotchas). Append one `evidence` ledger line `E-P1` with the counts by check and by triage label.
    `G1.1 · check · pass: evidence/p1.jsonl ends with its summary line and every error and warn finding has a triage label · on fail: step 5 for a missing or cut file, step 6 for a label · record: E-P1, evidence/p1.jsonl`

## P2 Judgment pass (G2.1)

7. **Choose the documents**: every document with a P1 finding marked `true`, every document that defines a process (ordered steps, a gate or a cadence: each SKILL.md, a standard's procedure, a governance flow), and every document the owner named. The rest are listed on the sheet as "mechanical only". Over about 40 documents: read the process documents and those with error findings first, list what was not reached under Not checked, and estimate a follow-up run.
8. **Read and judge** each chosen document in full against the judgment checks of `references/judgment-checklist.md` (read it before the first document). Each failed check is one line in `evidence/judgment.jsonl` with the checker's shape (`check` is the J-ID, plus `file`, `line`, `severity`, `message`), quoting the `file:line` that proves it; a document with no failure gets one line with check `clean`. A claim that depends on another document names both locations.
    - **Reading at scale.** A large scope may go to read-only reader subagents with the checklist ([R-AGT-01], [R-AGT-02]); by default `eos-reviewer`, two at a time, returning JSONL lines only, because a JSONL return merges without rereading. Their findings stay `probable` until you check the quoted line.
    - **Confirmation.** Before the sheet, each failure of severity `error` is confirmed or refuted by a reader that is not its author, because an author grades its own findings kindly: by default one `eos-reviewer` in a fresh context, given only those failures, their quoted lines and the checklist. A refuted one is dropped; an undecided one stays `probable`.
    `G2.1 · evidence · pass: every chosen document has at least one line in evidence/judgment.jsonl, and every failure quotes a file:line that exists · on fail: step 8 for that document · record: E-P2, evidence/judgment.jsonl`

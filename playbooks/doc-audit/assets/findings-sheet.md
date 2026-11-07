# Doc audit: {scope}

Run: {run folder name}. Written in English; the owner gets a short summary in the owner's language. Nothing has been changed yet: each item below is fixed only on your answer.

## Facts

Every line ends with its label (contract §7).

- Scope: {paths} ({n} documents). Out of scope: {paths and why}. (confirmed, E-S0)
- Mechanical pass: {n} files, {errors} error, {warns} warn, {infos} info; term check {ran | skipped | failed closed}{; working-tree term check over {n} changed files: {no hit | {n} files}}. (confirmed, E-P1, `evidence/p1.jsonl`)
- Triage: {true} true, {false positives} false positive, {intended} intended. ({confirmed | probable}, E-P1)
- Judgment pass: {n} documents read ({n} with findings, {n} clean); {f} failures: {i} on items, {j} in No fix. (confirmed, E-P2, `evidence/judgment.jsonl`)
- Defaults taken: {each default and each deviation from the playbook, one per line, each with the fact it rests on and its label ({label}, {evidence ID}) | none ({label}, E-S0)}.

## Per document

| Document | (a) rules | (b) process | (c) signal | Findings | Verdict |
|---|---|---|---|---|---|
| {path} | {1-5} | {1-5 or n/a} | {1-5} | {check IDs} | {keep · fix · merge into <file> · archive · cut} |

Mechanical only (not read): {paths, or "none"}.

## Items

Answer each item by its number and a letter: A fix as proposed · B fix with your edits (say them) · C leave it, report only · D false positive, add the allowlist row.

### {n}. {High | Medium | Low} · {one-line title}

- Findings: {check} at {file}:{line}{, ...} ({confirmed | probable}, {evidence ID}).
- Why it matters: {one line: what goes wrong for a reader or a run}.
- Proposed fix: {the change, worded so it can be applied as written}.
- Touches: {files}. Estimate: {minutes}.
- Class: {plain edit | rule or standard change: today vs proposed below ([R-DEL-06]) | safety net ([R-SAFE-01])}.
{- Today: "{current text}" / Proposed: "{new text}"  (rule or standard items only)}
{- Allowlist row: `{check}<TAB>{file}<TAB>{message text}`  (false-positive items only)}

## No fix

Failed judgment checks that get no item, each with why: {check at file:line: no fix: {reason} ({label}, E-P2) | none}.

## Not checked

{What was not reached or could not run, and why; or "nothing"}.

## Choices

1. Answer the items (for example "1A 2C 3B: <edit>"); I fix only those, then rerun the checker. Recommended: {which items, and why}.
2. Fix every High item as proposed and leave the rest open.
3. Stop here: the sheet and the report stay in the run folder, nothing changes.

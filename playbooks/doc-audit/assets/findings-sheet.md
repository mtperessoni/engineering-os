# Doc audit: {scope}

Run: {subject}/runs/{run folder}. Written in English; the owner gets a short summary in the owner's language. Nothing has been changed yet: each item below is fixed only on your answer.

## Facts

Every line of this sheet that states a fact ends with its label, an evidence ID and never a file path (contract §7): Facts, sub-lines, findings, No-fix rows, Not checked lines and every answer echo that states a fact ("fixes left uncommitted"), "none" included.

- Scope: {paths} ({n} documents). Out of scope: {paths and why} (confirmed, E-S0).
- Mechanical pass: {n} files, {errors} error, {warns} warn, {infos} info; term check {ran, tracked files only | not run: {reason, e.g. the audited tree has no term-check hook} | failed closed: item {n}}{; working-tree term check over {n} changed files: {no hit | {n} files}} (confirmed, E-P1).
- Triage: {true} true, {false positives} false positive, {intended} intended ({confirmed | probable}, E-P1).
- Judgment pass: {n} documents read ({n} with findings, {n} clean); {f} failures: {i} on items, {j} in No fix (confirmed, E-P2).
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

Failed judgment checks that get no item, each with why; a missing failure path, owner or channel that no document names is a row here, never an invented fix: {check at file:line: no fix: {reason} ({label}, E-P2) | none ({label}, E-P2)}.

## Not checked

{What was not reached or could not run, each with `not run: <reason>` ({label}, {evidence ID}); or "nothing" ({label}, E-P2)}.

## Choices

1. Answer the items (for example "1A 2C 3B: <edit>"); I fix only those, then rerun the checker. Recommended: {which items, and why}.
2. Fix every High item as proposed and leave the rest open.
3. Stop here: the sheet and the report stay in the run folder, nothing changes.
4. Commit, for the fixes of choice 1 or 2: A) one commit per item, message in a file B) leave them uncommitted in the working tree (default when unanswered; the report says so). Recommended: {B, because nothing in your request asked for a commit and uncommitted fixes stay easy to review | A, because your request asked for a commit}.

{Written under the sheet after the answer:} Answers (G3.1): {item: answer as read}; commit {A | B, or unanswered: taken as B} ({label}, E-G3.1).

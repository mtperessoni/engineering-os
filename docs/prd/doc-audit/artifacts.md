# Artifacts

> Load this when you want to know what the owner sees in a doc audit, or which files a run leaves behind.

## What the owner sees

| Message or sheet | When | The owner decides | Template |
|---|---|---|---|
| Scope line | at the start | nothing; corrects the scope if wrong | `SKILL.md` step 4 |
| Findings sheet | after the judgment pass | each item A, B, C or D, and whether to commit | `assets/findings-sheet.md`; example `references/example-findings-sheet.md` |
| Sheet summary | right after the sheet | the item answers and the commit choice | `_shared/final-message.md` |

## The findings sheet

- **Facts**: scope, mechanical pass counts and the term check, triage counts, judgment pass counts, defaults.
- **Per document**: three scores (rules, process clarity, signal), the findings and a verdict (keep, fix, merge, archive, cut).
- **Items**: priority and title, findings with evidence, why it matters, the proposed fix as it would be applied, files, estimate, class, and today against proposed for a rule change.
- **No fix**, **Mechanical only**, **Not checked**, then the choices.

## The run folder

The folder RUN-LIFE-06 defines, for the subject DOC-RT-04 names, laid out as [run-artifacts](../_shared/run-artifacts.md) says (core files, role folders, `work/`). Its `intake.md` is the scope as read. What this playbook adds (RUN-ART-11):

| File | Holds | Written at |
|---|---|---|
| `sheets/findings.md` | the sheet, as printed | P3 |
| `evidence/p1.jsonl`, `evidence/p1-command.txt` | the checker's findings and the exact command | P1 |
| `evidence/judgment.jsonl` | one line per judgment failure, or "clean", in the checker's shape (RUN-ART-09) | P2 |
| `evidence/p4-dirty-before.txt` | HEAD and paths dirty before the fixes | P4 |
| `evidence/p5.jsonl` | the recheck | P5 |
| `evidence/p4-changed.txt` and the files-check output | what changed, checked against the answers | Finish |

## In the audited tree

Only the files of answered items change, edited in place; `tools/doc-audit/allow.tsv` gains a row per item answered D. Nothing is committed unless the owner chose the commit option.

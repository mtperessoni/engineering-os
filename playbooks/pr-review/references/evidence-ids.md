# Evidence IDs

Read when a ledger line or a sheet needs an evidence ID. The old step numbers stay as names of records (plan 086, D3), because the sheet, its example and the ledger's citation check read them; the `S0.` or `P<n>.` prefix places a line in its cockpit lane. A family is met by its suffixed lines (`E-P1.11` by `E-P1.11-1`, `shared/gates.md`). Gate records (`E-G3.1`), snapshots (`E-G3.1-snap`) and `F<n>`, `Q<n>`, `A<n>` (`references/finding-record.md`) are named elsewhere.

| ID | What its line holds | Cited by | Written where |
|---|---|---|---|
| `E-S0.3` | the resolved bindings (kind `read`) | Defaults lines, `report.md` | `references/request-and-scope.md` |
| `E-S0.6-estimate` | the scope line's estimate | the summary's Time line | `references/request-and-scope.md` |
| `E-P1.7` | the round, the route and the previous run (kind `read`) | the Run line; the next round | `references/review-state-and-range.md` §1 |
| `E-P1.8` | the existing review state (`evidence/review-state.json`) | Existing review state, Depends on, Defaults | `references/review-state-and-range.md` §2 |
| `E-P1.9` | the pin, the range and the head comparisons | PR and Range reviewed lines | `references/review-state-and-range.md` §3 |
| `E-P1.9-2` | base drift (`evidence/drift.txt`); the family's only suffixed line, numbered as the example has it | the Base line | `references/review-state-and-range.md` §3 |
| `E-P1.10` | the diff, the log and the integrity check (`evidence/integrity.txt`) | the Diff line, `report.md` | `references/finding-and-refuting.md` §1 |
| `E-P1.11-<n>` | one check run at the head, or at the merge base for what failed | Run versus read, Not reviewed | `references/finding-and-refuting.md` §2 |
| `E-P1.12` | the ticket and its criteria | the Ticket line and its criteria, Tracker | `references/review-state-and-range.md` §4 |
| `E-P2.13` | the change map (`evidence/change-map.txt`) | Only read, Safety nets touched | `references/finding-and-refuting.md` §3 |
| `E-P3.18-counts` | the findings by severity (kind `check`, artifact `ledger.jsonl`) | Findings, Verdict proposal, Stated condition, Not done, the summary | `references/verdict-and-sheet.md` §2 |

Before plan 086 S11b no step named `E-P1.8` to `E-P1.12` or `E-P2.13`; only the example sheet cited them.

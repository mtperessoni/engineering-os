# Evidence IDs

Read when a sheet, a brief or a record cites an `E-S<n>` or `E-G<n>` name and you are about to write or check it. The names are kept from the numbered steps this playbook no longer has, because tools read them (`checks.mjs` and `verify.mjs` open `evidence/E-S17.md`, `ledger.mjs snapshot` writes `E-S5`); each is now the name of the record below, appended as one `evidence` line when the run first holds that outcome and a sheet or gate will cite it (`shared/run-records.md`).

| ID | The outcome it holds | Written by or from |
|---|---|---|
| `E-S3` | The bindings and the defaults, as `ledger.mjs defaults <run>` printed them | `references/intake.md` §1 |
| `E-S4` | The intake: `intake.md` with its Items table, its attachments and the ticket's claims as read | no step appends it today; `references/intake.md` §2 writes `intake.md`, which this ID names for the sheets that cite it |
| `E-S5`, `E-S5-<n>` | The footing snapshot of each main checkout, then each recheck against it | `ledger.mjs snapshot <run>`, `references/intake.md` §3 |
| `E-S6` | The scope line's estimate | `references/intake.md` §3 |
| `E-S7` | The context map, `work/context-map.md` | no step appends it today; `references/reproduction.md` has the reproducer write the map this ID names |
| `E-S8-preflight` | The environment, the pre-flight answers, the test data and the readiness probe | `references/intake.md` §4 |
| `E-S9` | The reproduction test as written, `evidence/repro/<file>`, and its bound command | no step appends it today; `references/reproduction.md` has the reproduction test written before the first attempt, which this ID names |
| `E-S11-1` | The reproduction tests cleared from the tree before the no-reproduction sheet | `references/reproduction.md`, the no-reproduction sheet |
| `E-S13-<n>` | One check of the diagnosis rounds: a candidate refuted or held, a ticket claim settled, a finding seen | `references/diagnosis.md` §2 and §3 |
| `E-S14`, `E-S14-1` | The attribution (pre-existing or introduced, layer, repository); at a handoff, the trees cleared of tests | `references/diagnosis.md` §4 and §5 |
| `E-S17` | The regression test: red at the base and green at HEAD in its claim, the promotion in `evidence/E-S17.md` | `references/evidence-records.md` §3 |
| `E-S20` | The final verification: `evidence/final.md`, `verification/ac-matrix.md`, `verification/design-parity.md` | `references/evidence-records.md` §4 |
| `E-G1`, `E-G-PRE`, `E-G-REPRO`, `E-G-HANDOFF`, `E-G2`, `E-G4`, `E-G5`, `E-G-DOD-H4` | The gate line of that name, with the record it cites | the gate's section in the reference that holds it |
| `E-<gate id>-snap`, `E-Finish-snap` | The ledger's state at that gate (outward count, deviations, time) | `shared/run-contract.md` §6a |

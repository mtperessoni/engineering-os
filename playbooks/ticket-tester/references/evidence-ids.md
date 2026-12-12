# Step and evidence IDs

Read when a ledger line or a sheet needs a step or evidence ID. The playbook no longer numbers its steps; the numbers stay as names of records (plan 086, D3), because the ledger, the sheets, the cockpit and the tools read them. A `step` line takes the ID of the first column, and `next:` its bare number (`next: 13`); an `evidence` line takes `E-` and that ID, with the suffix the row gives. The `S0.` or `P<n>.` prefix places a line in its lane of the cockpit. Beyond this table: a gate's record is `E-<gate>` (`E-G-PLAN`), a waiting gate's snapshot `E-<gate>-snap` (`shared/run-clock.md`), a row's proof `E-AC-<n>`, a finding `F<n>`.

| ID | What its line or record holds | Cited as | Where |
|---|---|---|---|
| S0.0 | the contract parts read at the start | | `SKILL.md` Know-how |
| S0.1 | the project resolved | | `references/request-and-bindings.md` |
| S0.2 | the request: subject, partial, re-test or continuation | | `references/request-and-bindings.md` |
| S0.3 | the resolved bindings, in the claim (kind `read`, no file) | `E-S0.3` (bindings and defaults on the sheets and briefs) | `references/request-and-bindings.md` |
| S0.4 | intake: `intake.md` with `Sources` and `Claims` | | `references/test-plan.md` §0 |
| S0.5 | the subject commits: anchor and base per repository | | `references/test-plan.md` §0a |
| S0.6 | the surface | | `references/test-plan.md` §0a |
| S0.7 | the scope line, with `estimate_min` in its `state` | `E-S0.7-estimate` (plan sheet) | `references/test-plan.md` §8 |
| P1.8 | the rows | | `references/test-plan.md` §1 |
| P1.9 | the QA inputs | | `references/test-plan.md` §2 |
| P1.10 | traceability and coverage gaps | `E-P1.10` (report) | `references/test-plan.md` §3 |
| P1.11 | the design source and the design spec | | `references/test-plan.md` §4 |
| P1.12 | environment and identities; readiness, one line per prerequisite | `E-P1.12-ready` (plan brief) | `references/test-plan.md` §5, §5a |
| P1.13 | the go-ahead: G-PLAN, the plan sheet, G-ASK | | `references/test-plan.md` §8 |
| P2.14 | the existing checks at the subject and base | | `references/checks-and-proofs.md` §1 |
| P2.15 | each failure classified; G-BUILD | | `references/checks-and-proofs.md` §1, §6 |
| P3.16 | the stack and the commit it serves | `E-P3.16` (final sheet: tested on the stack serving the subject) | `references/checks-and-proofs.md` §2 |
| P3.17 | the UI rows and the specs the run wrote | `E-P3.17` (final sheet: specs not committed) | `references/checks-and-proofs.md` §2 |
| P3.18 | the API rows | | `references/checks-and-proofs.md` §3 |
| P3.19 | results, findings, the matrix and the QA hunt; G-AC | | `references/checks-and-proofs.md` §4, §6 |
| P4.20 | design parity, then the base batch | `E-P4.20` (final sheet: design) | `references/layout.md`, `references/checks-and-proofs.md` §2 |
| P5.21 | the re-read of the ticket, the heads and the base | `E-P5.21` (final sheet: subject) | `references/verdict.md` §1 |
| P5.22 | the computed verdict; the finding counts | `E-P5.22`, `E-P5.22-counts` (final and fix sheets) | `references/verdict.md` §2 |
| P5.23 | the final sheet | | `references/verdict.md` §3 |
| P5.24 | the answers and the outward items; G-REPORT | | `references/verdict.md` §4 |
| P6.25 | the fix sheet; G-FIX | | `references/fix-to-green.md` §2 |
| P6.26 | the fix tree and its baseline | | `references/fix-to-green.md` §3 |
| P6.27 | per finding, the regression test red, then the fix and its commit | | `references/fix-to-green.md` §4 |
| P6.28 | the related checks | | `references/fix-to-green.md` §4 |
| P6.29 | the review of the fix diff | | `references/fix-to-green.md` §4 |
| P6.30 | the re-test at the fix HEAD; G-GREEN | | `references/fix-to-green.md` §5 |
| 31 | closing: specs copied, the report, the DoD | | `references/closing.md` |

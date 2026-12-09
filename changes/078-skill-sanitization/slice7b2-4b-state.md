# Slice 7b-2 part 4b state (handed over at the call ceiling)

Base: `main` fast-forwarded at the start. Scope: the part E (ticket-tester) and part F (`playbooks/_shared/`) findings of `audit/reaudit.md` still open after part 3, plus C-5 and C-6.

## Done (in the commit that adds this file)

- **E-20, E-21.** `ticket-tester/references/test-plan.md` §4 cites `shared/design-parity.md` §1 for the roles, states and the undrawn-state rule, and step 11 (`p1-plan.md`) for the no-source question; step 11 gained the "frame found by the ticket key or the screen's name" recommendation it lacked.
- **E-23, E-24.** `finish.md` step 31 keeps only the closer's ticket-tester inputs; DOD-1 to DOD-5 are the five `SKILL.md` Done when bullets as written, DOD-6 its opening paragraph (the verdict), DOD-7 the finding form, DOD-8 the first and fourth Hard limits (the bug-resolution `closing.md` pattern). `assets/report.md` says DOD-1 to DOD-8.
- **E-25.** The R-OPS-01 restatements left p5-verdict step 23 and p6-fix step 25.
- **E-36.** The R-LANG-01 line left ticket-tester's plan, fix and final sheets (the same line in doc-audit, pr-review and run-audit templates is out of this part's scope).
- **E-37.** The question-tool line moved to `_shared/sheets.md` §7 and left plan-sheet and fix-sheet.
- **E-42 (test-plan.md).** "Production never", "is never written" and "never skipped" cut where the line or `SKILL.md` Hard limits already holds the limit.
- **F1 to F7.** Host files: the redaction rule cites `shared/redaction.md` and keeps the host's people fields and bot field; each write cites `shared/outward.md` §5; reuse-first, the post-create base/head comparison and the payload-per-run trap moved into `outward.md` §5 step 3; the provenance clause dropped; the timeout retry cites run-contract §4's side-effects check; the base and branch-deletion traps keep only the host trigger; the gh credential bullet is one limit with its mechanism; the Never bullets say prose only, because the calls run from a Node script the `ask` rules do not see (`rules/index.md`).
- **F9.** `outward.md` §5 step 5 names the tracker `ask` rules.
- **F12 = C-5, C-6.** Product's caps (2 rounds at G2.1, 3 per build wave, with their reasons) are registered in `review-brief.md` §1 Rounds; `product` p2-design and p3-build cite it. The Read when line names product's reviews.
- **F13.** review-brief §1 and `resume.md` cite `shared/subagents.md` §4d for a cut hand-back.
- **F14.** The default brief's check order is a default with its reason.

## Left

F16, F17, F18, F19, F23, F24, F27, F28, F29, F30, F31, F32, F33, F34, F37, F38, and E-42 beyond the three lines above (test-plan.md still has about a dozen "never"s, most a fact of their line). Suggested fixes are the re-audit's own; F34 is `run-contract.md:15`, F37 `exceptions.md:17` and `run-contract.md:143`, F38 `redaction.md:8-18`.

Tests at this state: tools/playbooks, run-state, doc-audit and cockpit `playbooks.test.mjs` 695 pass, 0 fail; doc-audit check after the `_shared/INDEX.md` rebuild in the same commit.

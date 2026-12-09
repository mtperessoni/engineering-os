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

Nothing. Part 4c (commit "Plan 078 slice 7b-2 (part 4c): last shared-file findings") closed the rest:

- **F16.** The message form (headline, item numbers with their reason, choices, fact lines as bullets) lives in `final-message.md` Rules; `sheets.md` §7 cites it and keeps the label-check exemption and the counts rule; `dod.md` §5 cites the template.
- **F17.** The template is the default shape with its reason (the owner reads the verdict and the choices first); a message may depart and say why. "At most three" claims became "about three, so the decision stays on one screen".
- **F18.** The stacked "never"s of the Labels bullet are facts with their reasons.
- **F19.** `closer-brief.md` step 2 cites `dod.md` §2 and §3 for the DoD table, timeline, deviations and H rows.
- **F23, F24.** `qa.md` keeps only its own limits on top of the `brief-common.md` Never, Ceiling and Return blocks; the product-code limit is labelled prose. `qa-brief.md` cites the common Ceiling block.
- **F27, F28, F30.** `ac-verify.md` §3 Order is a default with its reason; Browser runs cite [R-OPS-03]; the bars of `ac-verify.md` and `design-parity.md` cite [R-PROOF-01] P-AC and P-DESIGN and keep the tool sentence.
- **F29.** `items.md` Design items is one line citing P-DESIGN and `design-parity.md` (§5 for no design source).
- **F31.** The listed "never"s of `design-parity.md` are facts with their reasons.
- **F32.** `browser-testing.md` and `ac-verify.md` name roles (the e2e runner, its config, the kit's brief, session and run scripts, the browser server); the commands live in the kit template's `README.md`, `docs/login-and-identities.md` and `docs/red-triage.md`.
- **F33.** The sign-in secrets are one limit with its mechanism (the launcher refuses the storage and config tools) and the rest labelled prose.
- **F34.** The PowerShell form left run-contract §1.
- **F37.** `exceptions.md` X-BLOCKED and run-contract §8 keep the R-ASK-01 ID and the run-specific part.
- **F38.** `redaction.md` says once that no value is recorded, with `ledger.mjs append`'s refusal as the mechanism.
- **E-42 (rest).** The test-plan.md "never"s that restated a limit held elsewhere were cut or cite their home (dev-run folders, the qa.md finding rule, identity values, re-exploring a screen). Closed as facts of their own line, not restatements: the `doc` order (Sources), "An API row is never a gap", "A gap is never a finding by itself", "What it never wrote is absent", "never the previous run's scripts".
- **R-LANG-01 in three templates.** The "Written in English" line left doc-audit's and run-audit's `findings-sheet.md` and pr-review's `review-sheet.md`; `sheets.md` §7 already states the language rule. Their example sheets (`doc-audit/references/example-findings-sheet.md`, `pr-review/references/example-review-sheet.md`) still carry it: outside this part's edit scope.

Tests at this state: tools/playbooks, run-state, doc-audit and cockpit `playbooks.test.mjs` 695 pass, 0 fail; doc-audit check 0 errors. No heading changed, so `_shared/INDEX.md` was not rebuilt.

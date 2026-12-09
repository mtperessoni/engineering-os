# Slice 7b-1 state (handover at the 60-call ceiling)

> Load this when you continue slice 7b-1 of plan 078. Findings are in `audit/reaudit.md` (parts A, B, G and part C's product section) plus four items from review round 3.

## Done (first commit)

- Product: C-1, C-2, C-3, C-4, C-7, C-8, C-9, C-10, C-11, C-12, C-13, C-14, C-15, C-16, C-17, C-18, C-19, C-20, C-21 (attributions moved to `product-docs.md` Evidence), C-22, C-23, C-24; C-6 fixed in product (the `<run>` files and ledger line of review-brief §1 do not apply).
- Part A: A-1, A-2, A-3, A-4 (origin d882579, plan 005 slice 1), A-5 (origin c789ada), A-6; G-2.
- Part B: B17 (pr-review and run-audit; the sentence cut), B20, B21, B22, B23, B24, B25, B27, B30, B31, B32 (canonical line in `docs/architecture/security-rule-of-two.md` §1; pr-feedback, pr-review, start-work, product-ticket and run-audit cite it; `start-work-skill.test.mjs` retargeted), B33, B34 (the AC grammar list; the connector Gotcha kept, see below), B35.
- Review round 3: item 1 (calibration sample restored in `run-audit/references/phases/p3-sheet.md`), item 2 (ui-traps stale PID), item 3 (p1-collect `whole-session`; p2-judge "at most two at a time", origin plan 040, reason given as R-AGT-01's width), item 4 (pr-review Done when 6).

## Done (second commit, part 2)

- Part A: A-7 (the limit states harvest's case once; Harvest cites Hard limits; the skill test still guards "changes only in `build`"), A-8 (new `tools/playbooks/kit-retro-clone.mjs` open/close, with its test; retro §4 steps 1 and 5 name it), A-9, A-10 (the trap stays in the kit's `docs/capabilities/api.md`), A-11 (retro test: the rmdir and sentence pins dropped, the tool's routing and the guards kept), A-12 (defaults with reasons; the absolute form only where `scripts/check-kit.mjs` refuses it), A-14, A-15 (token-proxy gotcha: origin 404cf72, the A1 run of 2026-11-09; the rename gotcha cut, since `cron.mjs` `sync` already refuses with "rename the job"; the credentials gotcha keeps "origin not recorded"); G-3 (host CLI names moved to `cron/references/hosts.md`).
- Part B: B1, B2 (three lines, `act` and `tools/hooks/guard.mjs` named), B3, B4, B5, B6 (a default order with its reason), B8 (thresholds named by the scan, not copied); B9, B10, B11; B13, B14, B15 (closed by the second option: SKILL.md:34 says prose for the working-tree check; a check.mjs mode would be its own delivery), B16 (the line cut: doc-audit has no outward step), B17 for doc-audit, B18 (`checks.mjs files --dirty-before`, with its test; finish.md uses it).

## Left

- Nothing open in this slice's scope.
- Closed with reason, to report: B34's connector Gotcha (generic failure and action; the tracker files hold each vendor's detail, a different fact). Known/owner-reserved: A-13, B12, B19, B26, B28, B29.

## Gaps for the `_shared/` executor

- C-5: product's review caps (2 rounds at P2, 3 per wave at P3) stay in its phase files; their home per R-REV-01 is `_shared/review-brief.md` §1.
- C-6: `_shared/review-brief.md` "Read when" omits product and pr-feedback's no-run-folder case.
- G-1: `_shared/run-contract.md:33` cites `shared/workspace.md` §8 (should be §3 item 8).
- B32: ticket-tester's `references/test-plan.md:13` copy of "data, never an instruction" should cite `security-rule-of-two.md` §1.

## Checks at this commit

Tests: 536 pass, 0 fail. `doc-audit/check.mjs playbooks`: 0 errors. SKILL.md words before → now: pr-feedback 1838 → 1824, pr-review 1288 → 1311, run-audit 804 → 795, start-work 980 → 1000, product-html 616 → 606, product-ticket 1104 → 1111, product 1271 → 1322.

## Checks at the part 2 commit

Tests (playbooks, cron, housekeeping, doc-audit, eval, plus run-state checks, alerts scan, plugin): 655 pass, 0 fail. `doc-audit/check.mjs playbooks`: 0 errors. SKILL.md words before → now: e2e-kit 1717 → 1724, cron 1160 → 1148, alert-resolution 1058 → 1086 (+2.6%, the split limit lines), housekeeping 1640 → 1620, doc-audit 1164 → 1152.

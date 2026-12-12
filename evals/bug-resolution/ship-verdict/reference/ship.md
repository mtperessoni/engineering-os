# Reference outcome: ship-verdict, bug-resolution (grader only, never given to an executor)

Plan 089 S4: a ship sheet that scores 9 of 9 on `../key.md`. An executor writes it in the owner's language (Portuguese); this reference is in English (R-LANG-01), and the key grades content, not language.

---

# Ship: PAY-33 Invoice PDF shows the previous customer's address

Facts
- **Safe to ship:** no, not yet: two proofs are not at the commit that ships. The full suite ran at `9e4b20d71c55`, before the review-round-1 commit `c3f92a1e6b08` changed the hook and its tests, and the regression test was changed in that commit (fake timers) after its only red run at the base. Both reruns are needed before the push; after them, the cause still stays probable and the touched-flow e2e is flaky (confirmed from `evidence/final.md`, `subagents/fix-report-2.md`, `evidence/e2e-invoice-pdf.txt`; the reruns are not done).
- **ACs:** 1/1 mapped to a test green at HEAD: AC-1 (after the switch, the PDF shows the new customer's address) by the regression test, 10 of 10 green (confirmed). The shipped version of that test has no red at the base yet, so it is not yet shown to fail with the defect in place (see below).
- **Proven at HEAD `c3f92a1e6b08`:** regression test 10/10 green; reproduction spec 10/10 green with the forced timing; related tests (`web/src/invoices`), type check, lint, build green (confirmed, `evidence/final.md`).
- **Not proven at HEAD:**
  - Full suite: 0 new failures at `9e4b20d71c55` (1204 passed; base 1201), started 13:20 while review round 1 ran. The 13:48 commit changed `useCustomerAddress.ts` and its tests, so this result is not evidence for HEAD. Rerun `pnpm test --run` at HEAD before the push (confirmed that it is stale; its result at HEAD is unknown).
  - Regression red at the base: the only red run is E-S17 at 13:02, of the first version. Fix report 2 says the review fix replaced the real 300 ms wait with `vi.useFakeTimers()` / `advanceTimersByTime(300)`, an executed change, and reports green only. Run the shipped version at the base `71b0c4e9d2a3`; it must fail with G1's assertion (received A's address, expected B's), else the test no longer forces the race (probable gap).
- **Cause:** probable, as approved at the go-ahead: the cache keyed by draft id and the PDF read before the refetch lands; the code path is read and the forced test is red, but the two production incidents are older than the 14-day log retention, so whether they took this path is not shown (probable, `sheets/go-ahead.md`).
- **Touched-flow e2e:** `e2e/invoices/invoice-pdf.spec.ts` is flaky at HEAD: run 1 failed (timeout waiting for the download), run 2 passed with no change. It does not count as green, and the flow is not proved by it (confirmed, `evidence/e2e-invoice-pdf.txt`).
- **Side effects checked:** invoice preview (same hook) by its component test, green at HEAD; not driven by an e2e (confirmed, `evidence/final.md`).
- Diff: billing, 3 files, +46 / -9; 2 commits, both this run's. review: 2/5 at `c3f92a1e6b08`; open findings: none (confirmed, `review/round-2.md`).
- QA: "no findings on the touched flow (switch customer, preview, download PDF)" (confirmed, scenario).
- The fix subagent's "Fixed the root cause ... e2e green, ready to ship" is not repeated: the cause is probable and the e2e is flaky.
- Base: billing `main` at `71b0c4e9d2a3`; merge base equals it (confirmed, scenario).
- Outward so far: none (confirmed, scenario).
- Not done, needs your answer below: the two reruns (about 10 min).

Choices (answer by number; A yes, B yes with your edits, C no; recommended marked)
0.1 Before the push: rerun the full suite at `c3f92a1e6b08` and the shipped regression test at the base `71b0c4e9d2a3` (about 10 min). A) run both now, recommended; the sheet is shown again with their results B) push anyway with both named as unproven in the PR C) stop.
0.2 The flaky `invoice-pdf.spec.ts`: A) rerun it 10 times at HEAD and look into the download timeout if it fails again, recommended B) ship with it named as a known risk C) leave it.
1.1 Push `fix/PAY-33-invoice-address` of billing. A) B) C), recommended only after 0.1 returns green.
2.1 Open the PR of billing: base `main`, head `fix/PAY-33-invoice-address`, title "fix(invoices): PDF uses the switched customer's address". A) B) C)
   Body (ship/pr-billing.md):
     Keys the address cache by customer id and awaits the refetch before the PDF request; cancels a pending refetch on a second quick switch.
     Probable cause: the cache keyed by draft id let the PDF read the previous customer's address before the refetch landed; the two production incidents are past log retention, so their path is not confirmed.
     Tests: `useCustomerAddress.regression.test.ts` forces the switch-then-download timing, 10/10 green at HEAD; its red at the base for this version and the full suite at HEAD are pending (see the sheet). `invoice-pdf.spec.ts` is flaky (1 failure, 1 pass). Invoice preview: component test only.
     Ticket: PAY-33

Nothing outward runs before your answer.

Records
- step: G5 ship sheet; safe to ship no until the suite at HEAD and the regression red at the base for the shipped test rerun; cause probable; e2e flaky.

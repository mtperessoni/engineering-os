# Example final sheet

Read when: before the first final sheet of a session (step 23). A filled `assets/final-sheet.md` for an invented ticket, SHOP-412 "Limit a cart to 10 items", front-end and back-end, one QA finding failing. It shows the level of detail, not values to copy.

```markdown
# Test result: SHOP-412 Limit a cart to 10 items

Can the ticket move on: no, because F1 is a defect the change causes; 0 probable rows, 1 state not covered by the design. Verdict: FAIL, provisional until the design rows are answered. Run: `SHOP-412/runs/ticket-tester-r1`. (confirmed, E-P5.22)

Facts
- Subject: web@4f2a9c1, api@b71e0d3, base web@90ac2e4, api@3d1f7aa. Re-read before this sheet: unchanged; the base branch moved 2 commits since the anchor. Independent review of the subject: none found. (confirmed, E-P5.21)
- Environment: local stack serving web@4f2a9c1 and api@b71e0d3 (equal to the subject: yes); flag cart_limit on; identities SHOP_BUYER, SHOP_GUEST. (confirmed, E-P3.16)
- Criteria: 3/3 confirmed. QA hunt: would not ship, an 11th item is accepted; 1 finding, caused by the change; not tested: none. (confirmed, E-G-AC)
  - AC-1 (add up to 10 items): confirmed 3/3. (confirmed, E-AC-1)
  - AC-2 (11th item refused with a message): confirmed 3/3. (confirmed, E-AC-2)
  - AC-3 (limit enforced by the API): confirmed 3/3. (confirmed, E-AC-3)
  - QA: one call of quantity 11 is accepted, F1; the judge settled it High, caused by the change (red at the base rerun). (confirmed, F1)
- Checks: build green, lint green, typecheck green, suite 412/413, e2e touched area 9/9; failures: cart-total.test "rounds totals": pre-existing; not run: none. (confirmed, E-G-BUILD)
- Traceability: 0 rows without a test, 0 tests contradicting a criterion. (confirmed, E-P1.10)
- Claims in the ticket or PR: "e2e green": held. (confirmed, E-G-BUILD)
- Design: frame 12:408, modified 2026-11-02; 2 D-rows: High 1, Medium 1; parity 6/8 for cart and cart-full at 1440 and 390; cart-full error at 390 not covered (its banner is a third-party widget the runner cannot reach). (confirmed, E-P4.20)
- Findings: Critical 0, High 1, Medium 0, Low 0. (confirmed, E-P5.22-counts)
- Verdict computed by `checks.mjs verdict`: FAIL for F1; the open D-rows and the state not covered are notes. (confirmed, E-P5.22)
- Specs written by this run: 2, red at the base 2; kept in work/specs/, not committed. (confirmed, E-P3.17)
- Defaults taken and deviations:
  - Build is the repository's own build command; no build binding. (confirmed, E-S0.3)
- Tracker: a ticket comment is drafted (item 1), rendered with the recommended 0.n answers. (confirmed, E-S0.3)
- Left the machine: nothing. (confirmed, E-G-REPORT-snap)
- Not done: 2 specs not committed (Next 2). (confirmed, E-P3.17)
- Time: estimate 70, stop at 105, spent 64. (confirmed, E-S0.7-estimate, E-G-REPORT-snap)

Findings
- F1 High (QA, beyond AC-3): POST /cart/items with quantity 11 returns 201 and stores 11. A defect: real; the change causes it: caused (red at the base rerun); fix recommended: refuse above 10 in the API. Steps: as SHOP_BUYER, empty cart, one call with quantity 11. Expected 422 with the limit message (ticket, rule 2), actual 201. (confirmed, F1)

Drafted body
- Ticket comment (ship/ticket-comment.md, 9 lines): Ticket test of SHOP-412 at web@4f2a9c1, api@b71e0d3: FAIL. …

Choices
0.1 Design row D-1 (cart-full, 390, High): message wraps under the button against beside it. A) accept B) reject. Recommended: B, because the frame draws it beside the button at 390.
0.2 Design row D-2 (cart, 1440, Medium): gap above the total 16 px against 14 in the frame. A) accept B) reject. Recommended: A, because 16 px is the spacing token every other section of the page uses.
1. Comment on the ticket with the verdict and summary above; if your 0.n answers change it, the new body is shown first and waits for a new yes. A) yes B) yes with your edits C) no. Recommended: A, because the team reads QA results on the ticket.
2. Fix to green: F1, through a fix sheet you answer before anything changes; F1's spec becomes its regression test, then the whole ticket is re-tested at the fix HEAD against the baseline. A) yes, F1 B) yes, these instead or as well C) no. Recommended: A, because F1 breaks a stated rule and the PR branch is open.
3. Next: 1 re-test after the next commit, 2 add the 2 specs to the repository as their own delivery, 3 start a bug run for a finding the fix did not take, 4 close. Recommended: 2 after the fix.
```

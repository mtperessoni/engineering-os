# Example: a filled review sheet

Read when: you write the first review sheet of a session (step 18).

The project is fictional: a small storefront. Its web repository has the key `web`, is bound to GitHub with `pr_base: main`, and has no lens file. The tracker uses keys like `SHOP-n`. PR web#41 is stacked on web#40, which adds the coupon model. The owner typed: "review the PR 41 of web, approve if it's fine".

After refutation, two findings stand: one is new, and one High is already raised in an open thread. One candidate was dropped.

What makes it good:
- **Labels.** Every fact line ends with its label and evidence ID, the Run line, the Defaults, Outside the project, Verdict proposal, Stated condition and Run versus read lines included, each finding after its Suggest text, and each criterion cites the line or record that shows it.
- **Open threads.** The High an open thread already raises is counted for the verdict and cited, not drafted again.
- **Base drift.** Plain drift is a fact plus an update choice, not a finding.
- **Findings.** Each finding has a failure path a teammate can reproduce.
- **The stated condition** is quoted and checked rather than obeyed.
- **Every item can be answered by number.**

A merged PR would differ in four places: `Route: post-merge`, no verdict body, item 3 "Not offered: post-merge", and the follow-ups under item 6.

---

# Review: web#41 Apply coupon codes at checkout

Run: 2026-11-06-pr-review-pr-web-41-r1. review: 1/5. Route: first. (confirmed, E-P1.7)

Written in English; the owner gets a short summary in the owner's language.

Facts (no answer needed; every line ends with its label, contract §7)
- PR: web, feat/SHOP-212-coupons into main, state open, merge base 4b7d10e9c2aa, head 9c41e07ab2d3. Head moved since the previous round: first round. Head compared with the newest existing review: unchanged. (confirmed, E-P1.9)
- Range reviewed: from dependency head 51ad0c3e9b17, stacked on web#40 (open). (confirmed, E-P1.9)
- Base: 12 commits behind main (e02f4a7c1d58); host merge state clean; merge-tree clean. (confirmed, E-P1.9-2)
- Ticket: SHOP-212, five criteria, read through the tracker binding. (confirmed, E-P1.12)
  - AC-1 (a valid code lowers the total): met at `src/cart/coupons.ts:41` (confirmed, E-P1.11-1).
  - AC-2 (an expired code shows an error): met at `src/cart/coupons.ts:63` (probable, E-P2.13: read, no test reaches the error).
  - AC-3 (one code per cart): unmet (probable, F1).
  - AC-4 (codes in the order summary e-mail): covered by sibling PR web#43, named in the ticket; its head was not read (probable, E-P1.12).
  - AC-5 (a coupon has an end date): delivered by dependency PR web#40 at `src/cart/coupon.model.ts:12` of its head 51ad0c3e9b17 (confirmed, E-P1.12).
- Diff: 7 files, +212/-18, counted from evidence/numstat.txt; integrity check pass (7 headers, 7 numstat lines). Lenses applied: core passes only. Round result: ok. (confirmed, E-P1.10)
- Existing review state: open threads 2, cited, not redrafted: 88123 (button label): still open; 88130 (total below cost on a negative price): still open. Critical or High raised in an open thread and counted for the verdict: F2 (88130). Resolved by deletion: none. Approvals: none. Your state: unknown, default "none" (probable, the host returned 403 for the user read, E-P1.8). Build: pass (3 checks) (confirmed, E-P1.8).
- Depends on: web#40 merges first, because AC-5's end date lives there. Boundary: not paired. (confirmed, E-P1.8)
- Outside the project: none; every repository the change needs is `web`. (confirmed, E-P2.13)
- Safety nets touched: none. (confirmed, E-P2.13)
- Run versus read:
  - Run: F1 depends on timing, so the related tests ran at the head in a detached worktree: 14 pass, none failed, so there was no merge-base run (confirmed, E-P1.11-1). Typecheck of the 3 touched files: clean (confirmed, E-P1.11-2).
  - Only read: the CouponForm component and the price formatter (probable, E-P2.13).
  - Check warnings: none. Not reviewed: nothing (confirmed, E-P1.11-1).
- Bindings: pr_host github, pr_base main, tracker bound, review default, test_cmd bound. (confirmed, E-S0.3)
- Defaults taken and deviations:
  - The `review` binding names no lens file, so the review ran the core passes only (confirmed, E-S0.3).
  - The host returned 403 for the user read, so your review state is taken as none (confirmed, E-P1.8).
- Findings: Critical 0, High 2, Medium 0, Low 0; adjacent 0 (security 0); dropped after refutation 1 (by the fresh refuter 1). (confirmed, E-P3.18-counts)
- Verdict proposal: request changes, because F1 breaks AC-3 and F2 (open thread 88130) lets a total drop below cost. It is advice and posts nothing. (confirmed, E-P3.18-counts)
- Stated condition: "approve if it's fine". It does not hold, because F1 and F2 stand. It pre-fills the choices below; it does not answer them. (confirmed, E-P3.18-counts)
- Render check: pass. (confirmed, E-G3.1-render)
- Tracker: nothing the ticket needs, so no ticket comment is drafted. (confirmed, E-P1.12)
- Time: estimate 21 min, stop at 33, spent 16 at this sheet. (confirmed, E-S0.6-estimate, E-P3.18-time)
- Not done: nothing is posted until you answer; the re-review after the author's push goes to item 6. (confirmed, E-P3.18-counts)

Findings (ranked; full records are the ledger's evidence lines)
- F1 High by fresh `src/cart/coupons.ts:48`: a re-submitted coupon is applied a second time to the same cart. Failure path: tap Apply twice before the first response returns -> two discount lines, total below cost. Suggest: return early when the cart already holds this code, and add a test that applies the same code twice. (probable, F1)
- F2 High by self `src/cart/total.ts:22`, raised in open thread 88130: cited, not drafted: a negative unit price passes validation. Failure path: an item priced -5 -> the total is lowered by the line instead of rejected (the test ran). Suggest: as the thread asks. (confirmed, F2)

Adjacent observations (unchanged lines or earlier heads, never blocking; at most 3, plus every security observation)
- none

Dropped after refutation
- F3: the total could go negative, refuted by fresh: `src/cart/total.ts:30` clamps it at zero. (confirmed, F3)

Questions (at most 3)
- none

Drafted bodies (English; each rendered to ship/ and passed the render check)
- C1 inline `src/cart/coupons.ts:48` (ship/C1.md): If Apply is tapped twice before the first response comes back, this pushes the same code a second time and the cart gets two discount lines (AC-3 asks for one code per cart). Could we return early when `cart.coupons` already has this code? A test that applies the same code twice would lock it in.
- Summary (ship/summary.md):
  - Thanks, the flow reads well, and AC-1 and AC-2 work as described.
  - Two things before this goes in. The first is the double-apply on a fast double tap (inline on coupons.ts:48). The second is the negative price, which is already in thread 88130. The button label point is in its open thread too.
  - The branch is 12 commits behind main; could you update it before merge?
- Verdict body (ship/verdict.md): Requesting changes for the double-apply on coupons.ts:48 (AC-3) and the negative price in thread 88130; details inline. Happy to re-review once they are in.
- Ticket comment (ship/ticket-comment.md): none: nothing the ticket needs.

Choices (A yes, B yes with your edits, C no; recommended answer marked, with one line of why; a pre-filled item shows "A (condition)")
1.1 Post inline comment C1 as drafted. Recommended: A, because it is the High that blocks AC-3.
1.* Group line: 1.1 A as drafted.
2. Post the summary comment as drafted. Recommended: A, because it ties the inline comment to the open thread.
3. Submit the verdict: request changes, with ship/verdict.md. Recommended: A, because F1 and F2 stand. Your condition "approve if it's fine" pre-fills C for an approval.
4. Not offered: nothing the ticket needs.
5. Ask the author to update the branch from main before merge: A keep the update line in the summary, C drop it. Recommended: A, because 12 commits of drift is cheap to fix now.
6. Next (not outward): 1 review again when the author pushes, 2 close the run after posting. Recommended: 1.

Answer like "1.* A 2A 3A 5A 6.1". A B re-renders that body, shows it again and waits for a new yes. A C is not posted and goes to the report's Not done. An unanswered item blocks only itself. Nothing outward runs before your answer to each item; a stated condition only pre-fills it.

---

The summary to the owner goes in the owner's language; it is shown here in English. Each fact is labelled, the counts are the sheet's own, the Defaults line is repeated, and the item numbers are the sheet's own: "PR 41 of web: 2 High, a coupon applied twice on a double tap and a negative price, already in thread 88130 (confirmed, E-P3.18-counts). I propose request changes; your condition 'approve if it's fine' does not hold (confirmed, E-P3.18-counts). Defaults: core passes only, no lens file (confirmed, E-S0.3); your review state taken as none, the host returned 403 (confirmed, E-P1.8). Nothing was posted (confirmed, E-G3.1). Answer: 1.* A 2A 3A 5A 6.1 (recommended)."

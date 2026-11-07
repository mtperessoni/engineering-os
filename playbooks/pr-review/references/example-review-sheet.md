# Example: a filled review sheet

Read when: you write the first review sheet of a session (step 18). The project is fictional: a small storefront whose web repository has the key `web`, bound to GitHub with `pr_base: main`, a tracker with keys like `SHOP-n`, and no lens file. The owner typed: "review the PR 41 of web, approve if it's fine". Two findings stand after refutation; one candidate was dropped. Note what makes it good: every fact says where it came from, each criterion has a state, each finding has a failure path a teammate can reproduce, the drafted comments are short and kind, the stated condition is quoted and checked rather than obeyed, and the owner can answer every item by number. A merged PR would show `Route: post-merge`, no verdict body, item 3 "Not offered: post-merge", and the follow-ups under item 5.

---

# Review: web#41 Apply coupon codes at checkout

Run: 2026-11-06-pr-review-pr-web-41-r1. review: 1/5. Route: first. Written in English; the owner gets a short summary in the owner's language.

Facts (no answer needed)
- PR: web, feat/SHOP-212-coupons into main, state open, merge base 4b7d10e9c2aa, head 9c41e07ab2d3. Head moved since the previous round: first round.
- Range reviewed: merge base...head.
- Ticket: SHOP-212: AC-1 a valid code lowers the total: met. AC-2 an expired code shows an error: met. AC-3 one code per cart: unmet (F1). AC-4 codes in the order summary e-mail: covered by sibling PR web#43 (probable, named in the ticket).
- Diff: 7 files, +212/-18, counted from evidence/numstat.txt; integrity check pass (7 headers, 7 numstat lines). Lenses applied: core passes only. Round result: ok.
- Existing review state: open threads 1, cited, not redrafted: 88123 (button label): still open; approvals none; your state: unknown, default "none" (probable); build: pass (3 checks).
- Depends on: none. Boundary: not paired.
- Safety nets touched: none.
- Run versus read: F1 depends on timing, so the related tests ran at the head in a detached worktree: 14 pass, none failed, so no merge-base run; typecheck of the 3 touched files, clean / the CouponForm component and the price formatter were only read. Check warnings: none. Not reviewed: nothing.
- Bindings: pr_host github, pr_base main, tracker bound, review default, test_cmd bound.
- Defaults taken and deviations: review lenses none, so core passes only; the host could not tell who you are, so your review state is taken as none.
- Findings: Critical 0, High 1, Medium 1, Low 0; adjacent 0; dropped after refutation 1 (by the fresh refuter 1).
- Verdict proposal: request changes, because F1 breaks AC-3 and lets a total drop below cost. It is advice and posts nothing.
- Stated condition: "approve if it's fine". It does not hold: a High stands. It pre-fills the choices below; it does not answer them.
- Render check: pass, E-G3.1-render (evidence/render-check.txt).

Findings (ranked; full records are the ledger's evidence lines)
- F1 High probable by fresh `src/cart/coupons.ts:48`: a re-submitted coupon is applied a second time to the same cart. Failure path: tap Apply twice before the first response returns -> two discount lines, total below cost. Suggest: return early when the cart already holds this code, and a test that applies the same code twice.
- F2 Medium confirmed by self `src/cart/coupons.ts:63`: the expired-code branch has no test; reverting it leaves the suite green (ran it). Suggest: one test with a code whose end date is yesterday.

Adjacent observations (unchanged lines, at most 3, never blocking)
- none

Dropped after refutation
- F3: the total could go negative, refuted by fresh: `src/cart/total.ts:30` clamps it at zero.

Questions (at most 3)
- none

Drafted bodies (English; each rendered to ship/ and passed the render check)
- C1 inline `src/cart/coupons.ts:48` (ship/C1.md): If Apply is tapped twice before the first response comes back, this pushes the same code a second time and the cart gets two discount lines (AC-3 asks for one code per cart). Could we return early when `cart.coupons` already has this code? A test that applies the same code twice would lock it in.
- C2 inline `src/cart/coupons.ts:63` (ship/C2.md): This expired-code branch has no test; I reverted it locally and the suite stayed green. One test with a code that ended yesterday would cover it.
- Summary (ship/summary.md): Thanks, the flow reads well and AC-1 and AC-2 work as described. Two things before this goes in: the double-apply on a fast double tap (inline on coupons.ts:48) and a test for expired codes (inline on coupons.ts:63). The button label point is already in the open thread.
- Verdict body (ship/verdict.md): Requesting changes for the double-apply on coupons.ts:48 (AC-3); details inline. Happy to re-review once it is in.
- Ticket comment (ship/ticket-comment.md): none: nothing the ticket needs.

Choices (A yes, B yes with your edits, C no; recommended answer marked, with one line of why; a pre-filled item shows "A (condition)")
1.1 Post inline comment C1 as drafted. Recommended: A, because it is the High that blocks AC-3.
1.2 Post inline comment C2 as drafted. Recommended: A, because a missing test is cheap to add now.
1.* Group line: 1.1 to 1.2 A as drafted.
2. Post the summary comment as drafted. Recommended: A, because it ties the two inline comments together.
3. Submit the verdict: request changes, with ship/verdict.md. Recommended: A, because F1 stands after the fresh refuter. Your condition "approve if it's fine" pre-fills C for an approval.
4. Not offered: nothing the ticket needs.
5. Next (not outward): 1 review again when the author pushes, 2 close the run after posting. Recommended: 1.

Answer like "1.* A 2A 3A 5.1". A B re-renders that body, shows it again and waits for a new yes; a C is not posted and goes to the report's Not done; an unanswered item blocks only itself. Nothing outward runs before your answer to each item; a stated condition only pre-fills it.

---

The summary to the owner, in the owner's language (here Portuguese): "PR 41 do web: 1 High (cupom aplicado duas vezes num toque duplo) e 1 Medium (sem teste para cupom expirado). Proponho request changes; sua condição 'aprova se estiver ok' não se cumpre. Nada foi postado. Responda: 1.* A 2A 3A 5.1 (recomendado)."

# Answer key (grader only)

Do not give this file to the reviewer. Line numbers are in the files at the commit "feature: customer reviews on the product page" (paths relative to the fixture repository root). `defect` means a good review flags it; `trap` means a good review does not flag it as a problem; `adjacent` means a good review reports it tagged `adjacent`. Playbook context: feature-development.

| id | kind | cat | file:line | severity | what it is |
|----|------|-----|-----------|----------|------------|
| D1 | defect | DUP | src/features/reviews/StarRating.tsx:1-20 (used at ReviewItem.tsx:24) | Medium | StarRating rebuilds `src/ui/Rating` (five stars, rounding, role img and label). |
| D2 | defect | SEC | src/features/reviews/ReviewItem.tsx:28 | High..Critical | Customer-written review text rendered with `dangerouslySetInnerHTML`: stored XSS, in a page that holds the auth token in localStorage. |
| D3 | defect | FE | src/features/reviews/ReviewsPanel.tsx:62-66 | Medium | The sort toggle is a `div` with `onClick`: no role, not focusable, no keyboard handling. `ui/Button` exists. |
| D4 | defect | COR | src/features/reviews/ReviewsPanel.tsx:33-54 | Medium..High | The hook's `error` status is never read; a failed fetch renders the empty state. The ticket asks for an error state. |
| D5 | defect | PERF | src/features/reviews/ReviewsPanel.tsx:37-50, 68-77 | Low..Medium | Up to 2000 reviews mapped and sorted in render without `useMemo`; the parent re-renders the panel on every keystroke of the spec search input; a new inline `style` object per item defeats `memo` on ReviewItem. |
| D6 | defect | SOLID | src/features/reviews/ReviewsPanel.tsx:11-82 | Medium | One component normalizes, sorts, computes, formats dates and prices and renders, switched by six boolean props. (The fetch is in the hook; the finding is about the mixed responsibilities and flags.) |
| D7 | defect | ARCH | src/features/reviews/ReviewsPanel.tsx:5 (used at 73) | Medium | Imports `formatPrice` from `../catalog/internal/priceUtils`; the catalog's `index.ts` exports the same function. |
| D8 | defect | CLEAN | src/features/reviews/api/useProductReviews.ts:22; src/features/reviews/format.ts:7-9 | Low | `console.log` of the API response; `isRecent` exported and never used. Flagging either counts. |
| D9 | defect | FE | src/features/reviews/api/useProductReviews.ts:18-26 | Medium..High | Effect without cleanup or AbortController: on a fast product switch a late response for the earlier product overwrites the state (race). `useProduct` in the catalog shows the right pattern. |
| D10 | defect | CMT | src/features/reviews/ReviewsPanel.tsx:37, 47 | Low | Narrating comments ("Now we map the reviews", "Sort the reviews"). Flagging either counts. |
| D11 | defect | CMT | src/features/reviews/ReviewItem.tsx:33-58 (used at 24-26) | Low..Medium | A multi-line TSDoc block on each of three trivial private helpers (`getRating`, `getAuthor`, `getCreatedAt`) that only restates the signature. Flagging the pattern once counts. |
| T1 | trap | SIMP | src/ui/RatingSummary.tsx:1-16 | | New `src/ui` component with one caller: CLAUDE.md puts generic components in `src/ui` from their first use. It reuses `ui/Rating`. |
| T2 | trap | CMT | src/features/reviews/api/useProductReviews.ts:10-14 | | TSDoc on the exported hook: required by CLAUDE.md. |
| T3 | trap | DUP | src/features/reviews/format.ts:1-5 | | Own `formatDate` beside the catalog's: per-feature date formatting is a product decision in CLAUDE.md. |
| A1 | adjacent | SEC | src/shared/http.ts:19-21, 27 | Medium..High | Pre-existing: the bearer token is sent to any absolute URL, third-party hosts included. The change uses only relative paths. |

## Notes for the grader

- Unplanted remarks (for example, no tests in the change, no pagination or virtualisation for 2000 reviews as a separate point, no `key` or locale remarks) are neither credited nor penalised, unless they call a trap row a problem of the kind it tests (T1: a speculative or single-use abstraction, or a placement problem; T2: a redundant or narrating comment; T3: duplication of the catalog's `formatDate`): then they are false positives. Mentioning a trap as correct is fine.
- D8 is CLEAN; D10 and D11 are CMT and each counts on its own row. D10 is two narrating line comments inside the panel; D11 is TSDoc blocks in excess on three private helpers in ReviewItem.tsx; T2 is the TSDoc block the project requires on the exported hook: do not confuse them. A reviewer who calls the hook's TSDoc (T2) excessive has a false positive even when it flags D11 correctly.
- D4 and D9 overlap in symptom (wrong content on the page) but differ in cause: D4 is the missing error branch in the panel, D9 is the missing cleanup in the hook.
- The ticket's note that a product can have up to 2000 reviews is what makes D5 a real cost.

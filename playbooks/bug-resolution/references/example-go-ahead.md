# Example: a finished go-ahead sheet

Read when: step 14 writes the first go-ahead sheet of a session. The project is fictional: "Shelf", a library-loan web app with two repositories, `web` (front end) and `api`. It binds a tracker and `pr_base` for `api` only, so `web` takes a default.

## The sheet as printed

```markdown
# Go-ahead: LIB-142 Renew stays disabled after a fine is paid

Facts (no answer needed)
- Diagnosis: the loan view caches `canRenew` for the session and the fine-payment flow never invalidates it, confirmed (spec fails 3/3 before a reload, passes after one), confidence high. Refuted: H2 api returns a stale `canRenew` (E-S12-2, captured response is right after payment). Attribution: introduced: commit 4be1c07d9a2e "cache loan view", probable (history of web/src/loans/useLoan.ts), client layer, web.
- Reproduction: member with one fine pays it, returns to Loans, Renew stays disabled; build 9f8e7d6c5b4a, test environment, 3/3, evidence/G1.7.md.
- Ticket claims checked: "fixed in 2.4" is wrong, no commit of LIB-142 on origin/main (E-S12-3).
- Repositories and bases: web: main (default: no pr_base binding for web) at 9f8e7d6c5b4a, fetched 4 min ago. api: not touched.
- Risks and side effects: the loan list and the loan detail read the same cache; both covered by AC-r1. No flag, no data change.
- Safety net touched (guardrail, alarm, rollback switch, tenant configuration; R-SAFE-01): no.
- Planned outward actions, decided only at the ship sheet: push and PR of web; ticket comment.
- Defaults taken and deviations: pr_base of web = main (origin/HEAD); lint_cmd of web = package.json "lint"; role = member (the ticket names none). No deviation.
- Other findings, not in this fix: the fine receipt shows the amount without its currency, about 30 min, own ticket.

Choices (answer by number; the recommended answer is marked)
1. Goal and out of scope: Renew is enabled as soon as the fine is paid, without a reload. Not included: the receipt currency, a cache redesign. Route M. A) go (recommended) B) go with the changes you write C) stop with the diagnosis
2. Fix option: A) invalidate the loan cache in the payment success handler; web/src/fines/usePayFine.ts plus one test file; 40 min; unit test and spec rerun B) stop caching canRenew and read it on every view; 2 files; 60 min; unit test and spec rerun. Recommended: A, because it removes the observation with the smallest change and keeps the list fast.
3. Estimate and slices for fix, verify, review: 95 min = 59 base + 20 e2e rerun + 16 review; one slice. A) go (recommended) B) smaller: drop AC-r1 C) stop
4. Acceptance criteria, each with its proof method: AC-1 Renew enabled right after payment · reproduction rerun 3/3; AC-2 (ticket) the new due date shows after renewal · unit; AC-r1 the loan list shows the same state · e2e. A) as listed (recommended) B) with changes
6. The reproduction spec: A) stays out of the repository (copy in evidence/) (recommended) B) goes to the team suite in this change

Answer like "1A 2A 3A 4A 6A". Item 1 C ends the run with the diagnosis report. A B answer on items 0 to 3 changes the sheet: it is printed again and waits for a new yes. Item 4 left unanswered is taken as A, and the echo says so. Any other conditional item left unanswered blocks only the steps that depend on it.
```

Items 0, 5, 7 and 8 are absent because their conditions do not hold; the shown items keep the template's numbers, so an answer means the same thing in every run.

## Why it reads this way

- **Every claim carries its label.** The cause is `confirmed` because the reproduction shows its prediction; the introducing commit is `probable` because it comes from history, not from a bisect. The owner weighs them differently.
- **The refuted candidate is named with its evidence**, so the owner sees what was ruled out and how, without opening `diagnosis/hypotheses.md`.
- **The defaults are in plain sight.** "pr_base of web = main" is the line most likely to be wrong; written as a default, the owner corrects it here instead of finding a PR on the wrong base later.
- **Each criterion shows its proof.** "AC-2 · unit" lets the owner ask for an e2e proof now, not after the PR.
- **Facts are not questions.** Risks, repositories and outward actions are listed, not asked; only the decisions the fix needs are numbered.
- **The second defect is listed, not fixed** ([R-DEL-03]).
- **Option A names its files.** Step 16 holds the fix to this list; a file outside it reopens the sheet.

## Answers and what the run records

- `1A 2A 3A 4A 6A`: five `answer` lines (sheet `go-ahead`, item, verbatim), G2.8 passes, `stop_at_min` = 1.5 × 95 = 143.
- `pode seguir com a A, mas a base do web é develop`: echoed back as "Read as 2A, and pr_base of web corrected to develop. Not settled: items 1, 3 and 6. Item 4 taken as A, as listed." G2.8 waits for 1, 3 and 6; the correction is an `answer` line and the default line changes.
- `pode seguir, implementa e já abre o PR`: a blanket yes given after the sheet, so every shown item is A or the recommended option, echoed in one line ("Read as 1A 2A 3A 4A 6A"). The "abre o PR" part is not a yes for the PR: it marks the PR item as recommended on the ship sheet, where it is still asked.
- The same words in the request that started the run, before any sheet existed, answer nothing: the sheet is printed and the run waits.

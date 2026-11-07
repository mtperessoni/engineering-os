# Example: a filled feedback sheet

Read when: S1.3 writes the first feedback sheet of a session, to see what a good one looks like. The project is fictional. It is an invoicing web app with project id `x` and one repository with key `web`, hosted on GitHub. Its `project.yaml` binds `pr_host`, `pr_api.ep`, `pr_base` and `test_cmd`, and leaves the rest to the contract's defaults. The owner's request was "address the comments https://github.com/example-org/invoicer-web/pull/412".

What makes it good:
- **Every fact is labelled.** Each Facts line, sub-line and thread row ends with its one label and evidence ID, the Defaults, Outside the project, Planned outward actions and Time lines included.
- **The bindings and defaults are visible.**
- **Automated noise is counted, not answered.**
- **The false positive cites the line that refutes it.**
- **The owner's unpushed fix is verified, not redone**, and the test it loosened gets its own decision.
- **The fix decision carries a cost and a recommendation.**
- **The whole sheet can be answered in one line.**

---

# Feedback sheet: pr-web-412 feat: due-date reminders for invoices

Facts (no answer needed; every line ends with its label, contract §7)
- PR: open, head `3f9c2a1d7e04`, destination `main` (binding), reviewers' verdicts: 1 changes requested, 1 automated comment review. Author: the owner, checked. Run `2026-11-06-pr-feedback-pr-web-412-r1`. (confirmed, E-S0.4)
- Bindings (web): pr_host github, pr_api.ep `projects/x/extensions/EP-pr.md`, pr rest, pr_base main, workspace default (contract §2a, existing branch), tests default (`package.json` script `test`), test_cmd `npm test -- <path>`, lint_cmd default (`npm run lint`), typecheck_cmd default (`npm run typecheck`), full_suite default (`npm test`), repro default (none), tracker default (none: no ticket key in the branch), review default (core passes only). (confirmed, E-S0.3)
- Workspace: existing worktree `../web-412`, at `a71c09e4b2f3`, 1 commit ahead and 0 behind the remote branch. Baseline: starts after your answer, only when a fix is approved. (confirmed, E-S0.5)
- Ticket: none (no key in the branch or the title). (confirmed, E-S0.4)
- Comments: 15 listed over 1 page, 0 deleted skipped, 0 threads resolved by deletion; 7 open threads by 7 resolution reads: 5 from people, 1 bot claim, 1 bot status post (no reply), 0 new since a previous round. Triage: 1 fix-defect, 1 fix-change, 1 fixed-local, 1 answer, 1 out of scope, 1 owner question. (confirmed, E-S0.4, E-S1.1-status)
- Redacted at capture: none. (confirmed, E-S0.4)
- Thread table:
  - 8811 · `src/reminders/due.ts:27` · overdue shown after 21:00 for UTC-3 users · fix-defect · the comparison uses UTC dates (`due.ts:27`); the test is written after your answer · "Right: the comparison used UTC dates. Fixed to compare in the account's timezone; test added." (probable, E-S1.1-8811)
  - 8812 · `src/reminders/due.ts:12` · rename `calc` to `computeDueDate` · fix-change · 3 call sites, all in this PR · "Renamed in all three call sites." (confirmed, E-S1.1-8812)
  - 8814 · `src/reminders/list.tsx:40` · count says "1 reminders" · fixed-local · local commit `a71c09e4b2f3` adds the plural form · "Fixed in a71c09e4b2f3: plural forms for the count." (confirmed, E-S1.1-8814)
  - L1 · `src/reminders/list.test.tsx:58` · `'0 reminders'` -> `/^0 reminder/` · loosened test ([R-TEST-03]) · `a71c09e4b2f3` · see item 4.2. (confirmed, E-S0.5)
  - 8815 · `src/repo/invoices.ts:42` · bot: possible SQL injection in `findInvoices` · answer · bound parameters (`invoices.ts:42-47`) · "Not an injection: `status` and `dueBefore` are bound parameters, never concatenated." (confirmed, E-S1.1-8815)
  - 8817 · `src/mailer/index.ts` · move the mailer into its own service · out of scope · not in this PR's diff; about 180 min · "Agreed it should move; that's its own change, estimated at about 3 h, so this PR stays reviewable." (confirmed, E-S1.1-8817)
  - 8820 · conversation · switch the reminder rate limit off for one tenant so QA can test · owner question · the limit is a tenant setting ([R-SAFE-01]) · answered in the summary comment after your answer. (confirmed, E-S1.1-8820)
- Fixes: F1 `src/reminders/due.ts`, `src/reminders/due.spec.ts`, fix-defect (unit test `due.spec.ts > uses the account timezone`), 25 min; threads 8811. F2 `src/reminders/due.ts`, `src/reminders/send.ts`, `src/reminders/index.ts`, fix-change (lint, typecheck, related tests), 10 min; threads 8812. F3 fixed-local `a71c09e4b2f3`, verified by `list.test.tsx` red at the anchor and green at the local commit, 5 min; threads 8814. (probable, E-S0.5: no fix test has run yet; they run after your answer)
- E2E specs the fixes touch: `e2e/reminders.spec.ts`, found in the PR's own diff. (confirmed, E-S1.2)
- Local commits not on the remote: `a71c09e4b2f3` "plural forms for the reminder count" (fixes 8814); uncommitted: none. See item 6. (confirmed, E-S0.5)
- Outside the project: none; every thread points at code in `web`. (confirmed, E-S0.4)
- Planned outward actions, decided only at the replies sheet: push, replies, a summary comment (8820 is a conversation comment, which has no reply call), resolves, PR description update when a fix changes it, re-request of review. (confirmed, E-S0.4)
- Time: estimate 80 min, spent 14 at this sheet. (confirmed, E-S1.2-estimate, E-S1.3-time)
- Defaults taken and deviations:
  - tests, lint_cmd, typecheck_cmd and full_suite come from the `package.json` scripts, because `project.yaml` binds none of them; the check results will rest on them (confirmed, E-S0.3).
  - review: core passes only, because no lens file is bound (confirmed, E-S0.3).
  - tracker none: no ticket key in the branch or the title, so no acceptance items were read (confirmed, E-S0.4).

Choices (answer by number)
1. Goal and out of scope: answer the 6 threads that need an answer. Not included: 8817, the mailer move (about 180 min, its own delivery). A) go B) go with changes C) stop with the triage
2. Estimate for fix, verify, review: 80 min (28 base + 20 e2e, one spec + 10 review round + 12 for F1's test and option A + 10 for F3 and L1), one slice. A) go B) smaller C) stop
3. Triage per thread:
   3.1 8811: proposed fix-defect. A) as proposed B) other triage, say which C) leave unanswered
   3.2 8812: proposed fix-change. A) B) C)
   3.3 8814: proposed fixed-local. A) B) C)
   3.4 8815: proposed answer. A) B) C)
   3.5 8817: proposed out of scope. A) B) C)
4. Decisions inside a fix:
   4.1 F1 (8811): where does the timezone come from? A) the account's stored timezone, 25 min, 2 files B) the browser's timezone sent with the request, 45 min, 4 files plus an API field. Recommended: A, because reminders are sent by the server, where no browser exists.
   4.2 L1 `src/reminders/list.test.tsx:58` loosened in `a71c09e4b2f3`: A) restore the exact assertion `'0 reminders'`, 5 min B) keep it, with your reason. Recommended: A, because the regex also passes the "0 reminder" text the reviewer flagged ([R-TEST-03]).
5. Owner questions:
   5.1 8820: switching the rate limit off for a tenant changes a safety net. A) decline, and suggest a test tenant with a lower limit B) you change the setting yourself, the reply says so C) leave it to the reviewer, reply drafted as a question back.
6. Local commits not on the remote: A) keep `a71c09e4b2f3` as this branch's work, verify 8814 against it, and push it with the fixes B) leave it out of this run C) stop.
7. E2E rerun: A) rerun `e2e/reminders.spec.ts` headless, 3 in a row B) update it first, then rerun C) skip, say why

Recommended: "1A 2A 3.1A 3.2A 3.3A 3.4A 3.5A 4.1A 4.2A 5.1A 6A 7A", because the real defect gets a test, the owner's own fix is verified rather than redone, and the rest is answered with code references.

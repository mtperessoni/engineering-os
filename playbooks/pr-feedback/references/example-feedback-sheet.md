# Example: a filled feedback sheet

Read when: S1.3 writes the first feedback sheet of a session, to see what a good one looks like. The project is fictional: an invoicing web app, project id `x`, one repository with key `web`, hosted on GitHub. Its `project.yaml` binds `pr_host`, `pr_api.ep`, `pr_base` and `test_cmd`, and leaves the rest to the contract's defaults. The owner's request was "address the comments https://github.com/example-org/invoicer-web/pull/412".

What makes it good: every thread has a label, a status, evidence and a proposed reply. The bindings and the defaults are visible. Bot noise is counted, not answered. The false positive cites the line that refutes it. The fix decision carries a cost and a recommendation, and the owner can answer the whole sheet in one line.

---

# Feedback sheet: pr-web-412 feat: due-date reminders for invoices

Facts (no answer needed)
- PR: open, head `3f9c2a1d7e04`, destination `main` (binding), reviewers' verdicts: 1 changes requested, 1 automated comment review. Author: the owner, checked. Run `2026-11-06-pr-feedback-pr-web-412-r1`.
- Bindings (web): pr_host github, pr_api.ep `projects/x/extensions/EP-pr.md`, pr rest, pr_base main, workspace default (contract §2a, existing branch), tests default (`package.json` script `test`), test_cmd `npm test -- <path>`, lint_cmd default (`npm run lint`), typecheck_cmd default (`npm run typecheck`), full_suite default (`npm test`), repro default (none), tracker default (none: no ticket key in the branch), review default (core passes only).
- Workspace: made after your answer, only when a fix is approved. Baseline: starts after your answer, only when a fix is approved.
- Ticket: none (no key in the branch or the title).
- Comments: 14 listed over 1 page, 0 deleted skipped; 6 open threads: 4 from people, 1 bot claim, 1 bot status post (no reply), 0 new since a previous round. Triage: 1 fix-defect, 1 fix-change, 1 answer, 1 out of scope, 1 owner question. (E-S0.4)
- Redacted at capture: none.
- Thread table:
  - 8811 · `src/reminders/due.ts:27` · overdue shown after 21:00 for UTC-3 users · fix-defect · probable · the comparison uses UTC dates (`due.ts:27`); the test is written after your answer · "Right: the comparison used UTC dates. Fixed to compare in the account's timezone; test added."
  - 8812 · `src/reminders/due.ts:12` · rename `calc` to `computeDueDate` · fix-change · confirmed · 3 call sites, all in this PR · "Renamed in all three call sites."
  - 8815 · `src/repo/invoices.ts:42` · bot: possible SQL injection in `findInvoices` · answer · confirmed · bound parameters, a framework guarantee (`invoices.ts:42-47`) · "Not an injection: `status` and `dueBefore` are bound parameters, never concatenated."
  - 8817 · `src/mailer/index.ts` · move the mailer into its own service · out of scope · confirmed · not in this PR's diff; about 180 min · "Agreed it should move; that's its own change, estimated at about 3 h, so this PR stays reviewable."
  - 8820 · conversation · switch the reminder rate limit off for one tenant so QA can test · owner question · confirmed · the limit is a tenant setting ([R-SAFE-01]) · answered in the summary comment after your answer
- Fixes: F1 `src/reminders/due.ts`, `src/reminders/due.spec.ts`, fix-defect (unit test `due.spec.ts > uses the account timezone`), 25 min; threads 8811. F2 `src/reminders/due.ts`, `src/reminders/send.ts`, `src/reminders/index.ts`, fix-change (lint, typecheck, related tests), 10 min; threads 8812.
- E2E specs the fixes touch: `e2e/reminders.spec.ts`, found in the PR's own diff.
- Planned outward actions, decided only at the replies sheet: push, replies, a summary comment (8820 has no reply call), resolves, PR description update when a fix changes it, re-request of review.
- Defaults taken and deviations: tests, lint_cmd, typecheck_cmd and full_suite from `package.json` (the check results rest on them); review: core passes only, no lens file; tracker none, so no acceptance items were read. No deviation.

Choices (answer by number)
1. Goal and out of scope: answer the 5 threads that need an answer. Not included: 8817, the mailer move (about 180 min, its own delivery). A) go B) go with changes C) stop with the triage
2. Estimate for fix, verify, review: 70 min (28 base + 20 e2e, one spec + 10 review round + 12 for F1's test and option A), one slice. A) go B) smaller C) stop
3. Triage per thread:
   3.1 8811: proposed fix-defect. A) as proposed B) other triage, say which C) leave unanswered
   3.2 8812: proposed fix-change. A) B) C)
   3.3 8815: proposed answer. A) B) C)
   3.4 8817: proposed out of scope. A) B) C)
4. Decisions inside a fix:
   4.1 F1 (8811): where does the timezone come from? A) the account's stored timezone, 25 min, 2 files B) the browser's timezone sent with the request, 45 min, 4 files plus an API field. Recommended: A, because reminders are sent by the server, where no browser exists.
5. Owner questions:
   5.1 8820: switching the rate limit off for a tenant changes a safety net. A) decline, and suggest a test tenant with a lower limit B) you change the setting yourself, the reply says so C) leave it to the reviewer, reply drafted as a question back.
7. E2E rerun: A) rerun `e2e/reminders.spec.ts` headless, 3 in a row B) update it first, then rerun C) skip, say why

Recommended: "1A 2A 3.1A 3.2A 3.3A 3.4A 4.1A 5.1A 7A", because the one real defect gets a test and the rest is answered with code references.

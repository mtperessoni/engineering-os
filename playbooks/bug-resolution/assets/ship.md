# Ship: {ticket key or slug} {one-line title}

Facts (shared/outward.md §3)
{Labels: `shared/sheets.md`, Labels.}
- **Safe to ship:** {yes | no}, the answer to the choices below: {why, in one line: `checks.mjs proof` clean or what it names, the reproduction green at HEAD, the callers checked, what is still probable; touched flows unproved when no UI runner is bound} ({label}, E-S20).
- **ACs:** {confirmed}/{total} confirmed; failed: {rows | none}; untested or partly met: {each row and what would prove it | none} ({label}, E-S20).
- **Design:** {k}/{m} touched screens, states and breakpoints green by parity spec at {sha12}; not covered: {each, with its reason | none} | no design source, as the go-ahead said | no user-facing UI ({label}, E-S20).
- **Side effects checked:** {each caller or consumer outside the reproduced flow that the go-ahead listed (`work/diagnosis/options.md`), and how HEAD exercised it: test, e2e flow or read}; not checked: {each, and why | nothing} ({label}, {evidence ID}). {Security route: no exploit detail in any body; detail seen by {the go-ahead's item 6}.}
- Diff: {repository: files changed, +/- lines} ({label}, {evidence ID}). review: {N}/5 at {sha12} ({EP-review and lenses | core passes only}). Open findings: {none | list with severity}.
- Diagnosis: as approved at the go-ahead (sheets/go-ahead.md; report.md at Finish). Final verification: evidence/final.md at {sha12}{; test-only commits since it, unreviewed under G4's rule: sha12 and what each changes}; full suite {at that HEAD vs baseline in final.md | not run: full_suite bound as kind: none, the project's choice}; manual checks pending: {items 0.n | none} ({label}, E-S20).
- QA: {the QA verdict line; when QA had findings, then the judge's verdict line}; findings left open: {each Q<n>, judged severity and cause, one line; one a user would see is a numbered choice: A) fix it B) ship it as a known limitation | none} ({label}, E-S20).
- Bases: {repository: pr_base (binding | default | corrected at go-ahead); base check {pass | mismatch: what}} ({label}, {evidence ID}).
- Blocked (X-DEP): {none | item, what is missing, body file} ({label}, {evidence ID}).
- {Only with an item} Outside the project: {producer or dependency, owner, what the PR does meanwhile; state {state}} ({label}, {evidence ID}).
- Defaults taken and deviations since the go-ahead:
  - {each default, with the fact it rests on} ({label}, {evidence ID});
  - {each `deviation: true` line written since the G2 answer} ({label}, E-{step}-dev-{n});
  - {or: none, from the gate snapshot (contract §7)} ({label}, {its evidence ID}).
- Outward so far: {count of side_effect lines by action, or none} ({label}, E-G5-snap).
- Tracker: {ticket comment offered below | no tracker bound} ({label}, E-S3).
- Time: {minutes since the G2 answer} of the go-ahead estimate {min} ({label}, E-G5-snap, E-G2 for the approved estimate).
- Not done, needs no answer: {item, estimate ({label}, {evidence ID})}; {next item, estimate ({label}, {evidence ID})} | none ({label}, {evidence ID}).

Choices (answer by number; A yes, B yes with your edits, C no, which goes to Next; one item per repository and action; the recommended answer is marked)
0.{n} {Only per AC row still "probable: manual check pending"} Manual check of {AC id} on {repo}@{sha12}: {screen, steps, identity by env-var name, expected result}. A) it holds B) it fails: {what you saw}; back to step 17, nothing below runs C) not checked yet: to Next, the row stays probable. Answered before items 1 and 2; an A turns the row confirmed (shared/ac-verify.md §4).
1.{n} Push {branch} of {repository}. A) B) C)
2.{n} Open the PR of {repository} as rendered: base {pr_base}, head {branch}, title {title}. A) B) C)
   Body (ship/pr-{repository}.md):
     {summary}
     Root cause: {one or two sentences; security route: the area and the fix only}
     Tests: {the regression test, red at the base and green {N}/{N} at HEAD; other test names}
     Evidence: {links}
     Ticket: {key}
3. {Only with a tracker} Offer: a ticket comment, rendered to ship/ticket-comment.md (at most 15 lines) as `shared/outward.md` §2 says. Unanswered, it is C.
   {Rendered from assets/ticket-comment.md. Security route: no payload, no working steps against a deployed environment, no affected identities or records}
4.{n} {Only when real} Upload {media file} to {ticket | PR}. A) B) C)
   {On A: once the read-back confirms, delete the local file from vault evidence and the product tree ([outward.md §5 step 4]).}
{Only when real} Group line: "1.* 2.* A as rendered" answers every push and PR item.

Nothing outward runs before this answer, except push and PR items the go-ahead's answer asked for (`shared/sheets.md` §5a): then this sheet opens with "Running push and PR as you asked at the go-ahead; reply to stop" and those items are marked as running. A hyper run (`shared/hyper.md` §3) runs its push and PR (ready or draft, as that section says) at G5 the same way: that line says "as hyper mode asked", and the **Assumed decisions** list (§2 there) comes above the items. A B answer is re-rendered, checked and shown again before it runs.

{Written under the sheet after the answer:} Answers (G5): {item: answer as read}; {what ran, with its host id | nothing outward ran} ({label}, E-G5).

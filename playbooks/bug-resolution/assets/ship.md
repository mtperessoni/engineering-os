# Ship: {ticket key} {one-line title}

Facts
- Diff: {repository: files changed, +/- lines}. review: {N}/5. Open findings: {none | list with severity}.
- Tests: related checks {result}; reproduction {N} of {N}; full suite vs baseline {result}; AC matrix {met}/{total}.
- DoD status: reproduction {met|not met}; go-ahead {met|not met}; AC matrix {met|not met}; review {no open Critical or High | list}.
- Render check of every body: {no hits}, evidence/E-S5.3.md. {Security route: no exploit detail in any body; detail seen by {go-ahead item 7}.}
- Not done: {list with an estimate each}.

Choices (answer by number; A yes, B yes with your edits, C no; one item per repository and action, run-contract §9)
1.{n} Push {branch} of {repository}. A) B) C)
2.{n} Open the PR of {repository} as rendered: base {pr_base}, head {branch}, title {title}. A) B) C)
   Body (from ship/pr-{repository}.md):
     {summary}
     Root cause: {one or two sentences; security route: the area and the fix only}
     Tests: {red then green test names; rerun result}
     Evidence: {links}
     Ticket: {key}
3. Post the ticket comment as rendered (at most 15 lines, from ship/ticket-comment.md). A) B) C)
   {reproduction; root cause and attribution; fix and PR link; AC n/n; what QA checks and with which flags; what is not done; media links. Security route: no payload, no working steps against a deployed environment, no affected identities or records}
{Only when real} Group line: "1.* 2.* A as rendered" answers every push and PR item.

Nothing outward runs before this answer. A B answer is re-rendered and shown again before it runs.

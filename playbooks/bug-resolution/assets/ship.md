# Ship: {ticket key} {one-line title}

Facts
- Diff: {repository: files changed, +/- lines}. review: {N}/5. Open findings: {none | list with severity}.
- Tests: related checks {result}; reproduction {N} of {N}; full suite vs baseline {result}; AC matrix {met}/{total}.
- DoD status: reproduction {met|not met}; go-ahead {met|not met}; AC matrix {met|not met}; review {no open Critical or High | list}.
- Not done: {list with an estimate each}.

Choices (answer by number; A yes, B yes with your edits, C no)
1. Push the branch and open the PR as rendered, per repository.
   - {repository}: base {pr_base}, head {branch}, title {title}
   - Body:
     {summary}
     Root cause: {one or two sentences}
     Tests: {red then green test names; rerun result}
     Evidence: {links}
     Ticket: {key}
2. Post the ticket comment as rendered (at most 15 lines):
   {reproduction; root cause and attribution; fix and PR link; AC n/n; what QA checks and with which flags; what is not done; media links}

Nothing outward runs before this answer.

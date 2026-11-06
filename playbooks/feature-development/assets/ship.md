# Ship: {ticket key} {one-line title}

Facts
- Diff: {repository: files changed, +/- lines}, per slice {S1..Sn}. review: {N}/5. Open findings: {none | list with severity}.
- Tests: related checks {result}; full suite vs baseline {result}; AC matrix {met}/{total} (AC, states, adjacent flows); design parity {n}/{n} or none.
- DoD status: go-ahead {met|not met}; AC matrix {met|not met}; review {no open Critical or High | list}.
- Flags and deploy order: {flag keys and defaults}; {producer repository before consumer}.
- Time: planned {minutes} min, spent {minutes} min.
- Not done: {list with an estimate each}.

Choices (answer by number; A yes, B yes with your edits, C no)
1. Push the branch and open the PR as rendered, per repository.
   - {repository}: base {pr_base}, head {branch}, title {title}
   - Body:
     {summary of the behaviour}
     Acceptance criteria: {n}/{n}, matrix {link}
     Tests: {names of tests added; rerun result}
     Flags and deploy order: {notes}
     Evidence: {links}
     Ticket: {key}
2. Post the ticket comment as rendered (at most 15 lines):
   {what was built and PR link; AC n/n; what QA checks and with which flags, property and role; deploy order; what is not done; media links}

Nothing outward runs before this answer.

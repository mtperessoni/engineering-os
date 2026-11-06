# Ship: {ticket key} {one-line title}{ · slice S<n> of <m>, plan B}

Facts
- Diff: {repository: files changed, +/- lines}, per slice {S1..Sn}. review: {N}/5. Open findings: {none | list with severity}.
- Tests: related checks {result}; full suite vs baseline {result}; AC matrix {met}/{total} (AC, states, adjacent flows); design parity {covered}/{D-rows} from E-G3.4, deviations {k} decided at go-ahead item 5, or none.
- DoD status: go-ahead {met|not met}; AC matrix {met|not met}; review {no open Critical or High | list}.
- Flags and deploy order: {flag keys and defaults}; {producer repository before consumer}.
- Base check: {repository: merge-base equals base SHA {yes|no}; commits since origin/{pr_base} {only this run's|list}}.
- Time: planned {minutes} min, spent {minutes} min.
- Not done: {list with an estimate each}.

Choices (answer by number; A yes, B yes with your edits, C no; one item per repository and action, run-contract §9)
1.{n} Push {branch} of {repository}, in deploy order. A) B) C)
2.{n} Open the PR of {repository} as rendered: base {pr_base}, head {branch}, title {title}. A) B) C)
   Body (from ship/pr-{repository}{-S<n>}.md):
     {summary of the behaviour}
     Acceptance criteria: {n}/{n}, matrix {link}
     Tests: {names of tests added; rerun result}
     Flags and deploy order: {notes}
     Evidence: {links}
     Ticket: {key}
3. Post the ticket comment as rendered (at most 15 lines, from ship/ticket-comment.md). A) B) C)
   {what was built and PR link; AC n/n; what QA checks and with which flags, tenant and role; deploy order; what is not done; media links}
{Only when real} Group line: "1.* 2.* A as rendered" answers every push and PR item.

Nothing outward runs before this answer. A B answer is re-rendered and shown again before it runs. Each action is checked against the ledger first and recorded in it right after.

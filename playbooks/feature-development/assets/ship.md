# Ship: {ticket key} {one-line title}{ · slice S<n> of <m>, plan B}

Facts
- Diff: {repository: files changed, +/- lines}, per slice {S1..Sn}. review: {N}/5. Open findings: {none | list with severity}.
- Tests: related checks {result}; full suite vs baseline {result}; AC matrix {met}/{total} (AC, states, adjacent flows); design parity {covered}/{D-rows} from E-G3.4, deviations {k} decided on the go-ahead, or none.
- DoD so far: go-ahead {met|not met}; AC matrix {met|not met}; review {no open Critical or High | list}.
- Base: {repository: {pr_base} ({binding | default | corrected at go-ahead}); merge-base equals the base SHA {yes|no}; commits since origin/{pr_base} {only this run's | list}}.
- Render check: {pass}, {E-id}.
- Flags and deploy order: {flag keys and defaults}; {producer repository before consumer}.
- Blocked (X-DEP): {item: what is missing, body file} | none.
- Time: planned {minutes} min, spent {minutes} min.
- Not done: {list with an estimate each}.

Choices (one item per repository and action; A yes, B yes with your edits, C no; the recommended answer is marked)
1.{n} Push {branch} of {repository}, in deploy order. A) B) C)
2.{n} Open the PR of {repository} as rendered: base {pr_base}, head {branch}, title {title}. A) B) C)
   Body (ship/pr-{repository}{-S<n>}.md, in full):
     {summary of the behaviour}
     Acceptance criteria: {n}/{n}, matrix {link}
     Tests: {names of tests added; rerun result}
     Flags and deploy order: {notes}
     Evidence: {links}
     Ticket: {key}
3. {Only with a tracker bound; else the fact "no tracker bound"} Post the ticket comment as rendered (ship/ticket-comment{-S<n>}.md, at most 15 lines). A) B) C)
   {what was built and the PR link; AC n/n; what QA checks and with which flags, tenant and role; deploy order; what is not done; media links}
{Only when real} Group line: "1.* 2.* A as rendered" answers every push and PR item.

{Verify-only: Diff, Base and Flags are "none: no diff"; the push and PR items are absent, and the ticket comment, carrying the AC matrix result, is item 1.}

Nothing outward runs before this answer. A B answer is re-rendered, checked and shown again before it runs; a C goes to Next. Each action is checked against the ledger first and recorded in it right after.

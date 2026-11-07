# Ship: {ticket key} {one-line title}{ · slice S<n> of <m>, plan B}

Facts
{Each {label} is "(confirmed, E-<id>)" or "(probable, E-<id>)" per contract §7.}
- Diff: {repository: files changed, +/- lines}, per slice {S1..Sn} ({label}). review: {N}/5. Open findings: {none | list with severity} ({label}).
- Tests: related checks {result}; full suite vs baseline {result} ({label}).
- e2e: {k} specs, each red at its start commit ({E-ids}) and {N}/{N} green headless at {repo}@{sha12} | no UI runner bound: {rows} unit-green, manual check pending (items 0.n) ({label}).
- AC matrix at the final HEAD: {confirmed}/{total} confirmed, {k} probable: manual check pending (AC, states, adjacent flows); design parity {covered}/{D-rows}, deviations {k} decided on the go-ahead, or none ({label}).
- DoD so far: go-ahead {met|not met}; review {no open Critical or High | list}; G3.4 after review {met|not met} ({label}).
- Base: {repository: {pr_base} ({binding | default | corrected at go-ahead}) at {sha12 from rev-parse}; merge-base equals the base SHA {yes|no}; commits since origin/{pr_base} {only this run's | list}} ({label}).
- Render check: {pass} ({label}).
- Flags and deploy order: {flag keys and defaults}; {producer repository before consumer} ({label}).
- Outside the project: {none | producer: what is still needed, owner, what QA must wait for; state {state}} ({label}).
- Blocked (X-DEP): {item: what is missing, body file | none} ({label}).
- Defaults taken and deviations since the go-ahead: {each, with the fact it rests on | none} ({label}).
- Time: planned {minutes} min, spent {minutes} min ({label}).

Not done (needs no answer): {list with an estimate each}.

Choices (one item per repository and action; A yes, B yes with your edits, C no; the recommended answer is marked)
0.{n} {Only per row still "probable: manual check pending"} Check by hand, on {repo}@{sha12}, that {AC id} holds: {screen, steps, identity by env-var name, expected result}. A) yes, it holds B) no: {what you saw}; the slice returns to step 12 and no push or PR runs C) not yet: the row stays probable, in Next. Items 0.n come before items 1 and 2; how an answer changes the row is `shared/ac-verify.md` §4.
1.{n} Push {branch} of {repository}, in deploy order. A) B) C)
2.{n} Open the PR of {repository} as rendered: base {pr_base}, head {branch}, title {title}. A) B) C)
   Body (ship/pr-{repository}{-S<n>}.md, in full):
     {summary of the behaviour}
     Acceptance criteria: {n}/{n}, matrix {link}
     Tests: {unit and integration tests added; e2e specs added, red before the change and {N}/{N} green}
     Flags and deploy order: {notes}
     Evidence: {links}
     Ticket: {key}
3. {Only with a tracker bound; else the fact "no tracker bound"} Post the ticket comment as rendered (ship/ticket-comment{-S<n>}.md, at most 15 lines). A) B) C)
   {what was built and the PR link; AC n/n; what QA checks and with which flags, tenant and role; deploy order; what waits on a producer outside the project; what is not done; media links}
{Only when real} Group line: "1.* 2.* A as rendered" answers every push and PR item.

{Verify-only: Diff, Base and Flags are "none: no diff"; the push and PR items are absent, and the ticket comment, carrying the AC matrix result, is item 1.}

Nothing outward runs before this answer. A B answer is re-rendered, checked and shown again before it runs; a C goes to Next. Each action is checked against the ledger first and recorded in it right after.

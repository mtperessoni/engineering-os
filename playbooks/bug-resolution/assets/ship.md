# Ship: {ticket key or slug} {one-line title}

Facts (shared/outward.md §3)
- Diff: {repository: files changed, +/- lines}. review: {N}/5 ({EP-review and lenses | core passes only}). Open findings: {none | list with severity}.
- Tests: related checks {result}; reproduction rerun {N}/{N}; full suite vs baseline {result}; AC matrix {met}/{total}.
- Bases: {repository: pr_base (binding | default | corrected at go-ahead); base check {pass | mismatch: what}}.
- Render check of every body: {pass}, {evidence ID}. {Security route: no exploit detail in any body; detail seen by {the go-ahead's item 8}.}
- Blocked (X-DEP): {none | item, what is missing, body file}.
- Tracker: {ticket comment below | no tracker bound}.
- Time: {spent} of {estimate} min.
- Not done: {list with an estimate each}.

Choices (answer by number; A yes, B yes with your edits, C no, which goes to Next; one item per repository and action; the recommended answer is marked)
1.{n} Push {branch} of {repository}. A) B) C)
2.{n} Open the PR of {repository} as rendered: base {pr_base}, head {branch}, title {title}. A) B) C)
   Body (ship/pr-{repository}.md):
     {summary}
     Root cause: {one or two sentences; security route: the area and the fix only}
     Tests: {red then green test names; rerun result}
     Evidence: {links}
     Ticket: {key}
3. {Only with a tracker} Post the ticket comment as rendered (ship/ticket-comment.md, at most 15 lines). A) B) C)
   {reproduction; root cause and attribution; fix and PR link; AC n/n; what QA checks and with which flags; what is not done; media links. Security route: no payload, no working steps against a deployed environment, no affected identities or records}
4.{n} {Only when real} Upload {media file} to {ticket | PR}. A) B) C)
{Only when real} Group line: "1.* 2.* A as rendered" answers every push and PR item.

Nothing outward runs before this answer. A B answer is re-rendered, checked and shown again before it runs.

# Go-ahead: {ticket key} {one-line title}

Facts (no answer needed)
- Ticket: {summary in one line}; design reference {link|none}; last updated {time}; route {S|M|L}.
- Impact: {components and files}, reuse {existing code to model on}, consumers {list}, contracts {list}, flags and permissions {list}.
- Repositories, bases and ship order: {repo: origin/pr_base at short SHA, fetched {age}}; {producer before consumer}.
- Proof needs: {per AC group: identity by env-var name, flag state, data}; how each state is set {test double | listed identity}.
- Risks and side effects: {consumers, flags, data, adjacent flows, how each is checked}.
- Slices (each at most about 30 files or 2 hours):
  - S1 {name}: files {list}, ACs {ids}, {minutes} min, test level {unit|e2e}, leaves out {list}
  - S2 {name}: ...
- Planned outward actions, decided only at the ship sheet: push, PR per repository, ticket comment.
- Defaults taken for missing information: {binding or input: default taken}.

Choices (answer by number)
1. Goal and out of scope: {goal}. Not included: {non-goals, sibling and parent behaviour}. Route {S|M|L}. A) go B) go with changes C) stop with the impact map
2. Slice plan: {S1..Sn with minutes}. A) as listed B) merge or split (say how) C) stop
3. Estimate and PR plan: {total minutes}; one PR per delivery (default), per repository where the bases differ. A) go B) one PR per slice: each slice runs Build to Ship on its own branch cut from origin/{pr_base}, so a slice that needs an unmerged earlier slice waits for its merge C) stop
4. Acceptance criteria to prove{, required: rows derived from the description}: AC-1..n {ticket ACs}; AC-s {states: loading, empty, error, disabled, no permission, flag off}; AC-r {adjacent flows}; each with its proof method. Design rows: D-1..n {each with the AC that proves it, or item 5 | none}. A) as listed B) with changes
5. {Only when real} Design deviation: {D-n} {frame item} vs {what the code can do}. A) follow the frame B) keep current behaviour C) ask the designer
6. {Only when real} Safety net or flag: {flag, role or tenant change the proof needs; rollback reason}. A) yes B) use a test double instead C) no
7. {Only when real} Open decision: {question}. A) {default} B) {alternative}

Answer like "1A 2A 3A 4A". Items 1, 2 and 3 (and 4 when its rows are derived) must be A or B to proceed. Free text is welcome; it is recorded word for word against the item it answers.

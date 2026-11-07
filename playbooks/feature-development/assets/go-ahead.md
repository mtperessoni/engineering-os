# Go-ahead: {ticket key} {one-line title}

Facts (no answer needed)
- Ticket: {summary in one line}; status {status}; last updated {time}; route {S|M|L|verify-only}.
- {Only when the done check found it} Already done: {ticket status}; {PR n merged on date as short SHA | commit short SHA}; on origin/{pr_base}: {yes|no} ({E-id}).
- Impact: {components and files}; model on {canonical screen or helper, and its source}; consumers {list}; contracts {list}; flags and permissions {list}.
- Repositories, bases and ship order: {repo: origin/{pr_base} ({binding | default}) at {short SHA}, fetched {age}}; {producer before consumer}.
- Design: {D-1..n from {frame links} | none linked}.
- {Route L only} Design review (design-review.md): {k} boundary fields, rollout order {order}, incompatible during rollout {none | list}.
- {Only when a documented rule changes} Rule {name}: today {...}; proposed {...} ([R-DEL-06]).
- Proof needs: {per AC group: identity by env-var name, flag state, data}; how each state is set {test double | listed identity}.
- Risks and side effects: {each with how it is checked}.
- Other findings, not in scope: {defect or gap, estimate, its own delivery | none}.
- Slices (each at most about 30 files or 2 hours):
  - S1 {name}: files {list}, ACs {ids}, {minutes} min, test level {unit|integration|e2e}, leaves out {list}
  - {verify-only form} S1 Verify at origin/{pr_base} {short SHA}: files none, ACs all, {minutes} min, methods {list}; no branch, no PR
- Planned outward actions, decided only at the ship sheet: {push and PR per repository, ticket comment | ticket comment only | none}.
- Defaults taken and deviations: {binding or input: default taken}; {step skipped, reordered or changed: why} | none.

Choices (answer by number; the recommended answer is marked)
1. Goal and out of scope: {goal}. Not included: {non-goals, sibling and parent behaviour}. A) go B) go with changes C) stop with the impact map
   {Done check form} 1. Route (A and B each choose a route as they are; C stops): A) verify only, {minutes} min B) follow-up delivery for {gaps}, from origin/{pr_base} C) stop: accept it as done
2. Slice plan: {S1..Sn with minutes}. A) as listed B) merge or split (say how) C) stop
3. Estimate and PR plan: {total} min ({what drives it}); {one PR per delivery, per repository where the bases differ | no PR: no diff}. A) go B) one PR per slice: each slice runs Build to Ship on its own branch from origin/{pr_base}, so a slice that needs an unmerged earlier slice waits for its merge C) stop
4. Acceptance criteria{, required: rows derived from the description}, each with its proof method:
   - AC-1 {testable behaviour} ({method}: {test or spec});
   - AC-s1 {state} ({method}); AC-r1 {adjacent flow} ({method});
   - D-rows: {D-1..n, each with the AC that proves it or the item that decides it | none}.
   A) as listed B) with changes
{The items below only when real, numbered on from 5 with no gap, in this order.}
{n}. Frame links: the ticket mentions a design that could not be read ({why}). A) I send the links or screenshots B) build from the ACs; parity not checked
{n}. Model on: {candidate} vs {candidate} ({why each}). A) {candidate} (recommended: {why}) B) {other}
{n}. Design deviation: {D-n} {frame item} vs {what the code can do}. A) follow the frame ({cost}) B) keep current behaviour C) ask the designer
{n}. Safety net or flag: the proof of {rows} needs {flag, role or tenant} in state {x}. A) use a test double, no environment change (recommended) B) change it in {environment}, your explicit yes ([R-SAFE-01]); rollback {how} C) skip those rows
{n}. Open decision: {question, or a risk with more than one reasonable handling}. A) {default} (recommended) B) {alternative}

Answer like "1A 2A 3A 4A". Items 1, 2 and 3 (and 4 when its rows are derived) must be A or B to proceed. On the done-check form, item 1 A or B is the route and passes as answered, and 1C stops. Any other B is applied to the sheet, which is reprinted with the changed items marked for a new A. An unanswered item from 5 on blocks only the slices that depend on it. Free text is welcome; it is recorded word for word against the item it answers.

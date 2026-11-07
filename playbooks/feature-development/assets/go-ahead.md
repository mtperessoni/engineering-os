# Go-ahead: {ticket key} {one-line title}

Facts (no answer needed)
{Each {label} is "(confirmed, E-<id>)" or "(probable, E-<id>)" per contract §7, with an ID a step of this run wrote; every line below ends with one, "none" included, and a line whose facts rest on different records gets one label per fact. No line is exempt: a parent line that introduces sub-lines either states no fact or carries its own label, and an answer echo or note later written under this sheet that states a fact ("approved-files.txt written") carries one too.}
- Ticket: {summary in one line}; status {status}; last updated {time}; route {S|M|L|verify-only} ({label}).
- {Only when the done check found it} Already done: {ticket status}; {PR n merged on date as short SHA | commit short SHA}; on origin/{pr_base}: {yes|no} ({label}).
- {Only when the request asks a question, such as how it works today} Today: {answer, each statement with file:line} ({label}). {Split into sub-lines, the parent "Today:" states no fact (the base SHA belongs on the Repositories line) and each sub-line ends with its own label.}
- Impact: {components and files}; model on {canonical screen or helper, and its source}; consumers {list}; flags and permissions {list} ({label}).
  - Contract {name}: today {what it does now, the behaviour the feature reuses or changes}, `{file:line}` ({label}). {One sub-line per touched or reused contract, each from a read of its code, for example: `GET /api/books?query=` already matches titles, `server.mjs:14-18`.}
- Repositories, bases and ship order: {repo: origin/{pr_base} ({binding | default}) at {sha12 from rev-parse}, fetched {age}}; {producer before consumer} ({label}).
- Design: {D-1..n from {frame links} | none linked} ({label}).
- {Route L only} Design review (work/design-review.md): plan drafted in {run}/work/plan.md, copied to {plan_dir path | stays in the run folder} after the go-ahead; {k} boundary fields, rollout order {order}, incompatible during rollout {none | list} ({label}).
- {Only when a documented rule changes} Rule {name}: today {...}; proposed {...} ([R-DEL-06]) ({label}).
- Proof setup: UI runner {runner} from {the e2e binding | else the repro binding | else the runner config (default, under Defaults taken)}, specs in {folder} ({tracked | git-ignored: specs stay evidence unless item {n} says otherwise}), command {cmd} ({label}) | No UI runner bound: proof "unit + manual check" (default) ({label}).
  - Planned, no result yet: each e2e spec will run red at the slice's start commit before the change, and N of N ({n}) headless at the final HEAD; the runner and folder this rests on ({label}, {the proof-setup evidence ID}).
- Proof needs: {per AC group: identity by env-var name, flag state, data}; how each state is set {test double | listed identity} ({label}).
- Outside the project: {none: {why} | producer or dependency: what the run needs, owner {team}, meanwhile {stub | handoff | wait | criterion moved out}; state {state}} ({label}).
- Risks and side effects: {risk: how it is checked ({label})}; {next risk: how it is checked ({label})} | none ({label}).
- Other findings, not in scope: {defect or gap, estimate, its own delivery | none} ({label}).
- Slices (each within one slice of [R-DEL-01]; each line labels its file facts, such as a generated file or a line range, from the impact map):
  - S1 {name}: files {list, specs included}, ACs {ids}, {minutes} min, test level {unit|integration|e2e}, leaves out {list} ({label})
  - {verify-only form} S1 Verify at origin/{pr_base} {short SHA}: files none, ACs all, {minutes} min, methods {list}; no branch, no PR ({label})
- Planned outward actions, decided only at the ship sheet: {push and PR per repository, ticket comment | ticket comment only | none} ({label}).
- Defaults taken and deviations: {binding or input: default taken, resting on {the fact} ({label})}; {step skipped, reordered or changed: why ({label})} | none ({label}).

Choices (answer by number; the recommended answer is marked)
1. Goal and out of scope: {goal}. Not included: {non-goals, sibling and parent behaviour, criteria moved outside the project}. A) go B) go with changes C) stop with the impact map
   {Done check form} 1. Route (A and B each choose a route as they are; C stops): A) verify only, {minutes} min B) follow-up delivery for {gaps}, from origin/{pr_base} C) stop: accept it as done
2. Slice plan: {S1..Sn with minutes}. A) as listed B) merge or split (say how) C) stop
3. Estimate and PR plan: {total} min ({what drives it}); {one PR per delivery, per repository where the bases differ | no PR: no diff}. A) go B) one PR per slice: each slice runs Build to Ship on its own branch from origin/{pr_base}, so a slice that needs an unmerged earlier slice waits for its merge C) stop
4. Acceptance criteria{, required: rows derived from the description}, each with its proof method; one ID per row, a grouped ticket AC split into one ID per sub-bullet (AC-4a, AC-4b):
   - AC-1 {testable behaviour} (e2e: {spec path}); AC-2 {behaviour not shown in the UI} (unit: {test});
   - AC-s1 {state} ({method}); AC-r1 {adjacent flow} ({method});
   - {Only when a row depends on a producer outside the project} AC-n {behaviour}: needs {producer}, {how it is proved meanwhile};
   - D-rows: {D-1..n, each with the AC that proves it or the item that decides it | none}.
   A) as listed B) with changes
{The items below only when real, numbered on from 5 with no gap, in this order.}
{n}. Frame links: the ticket mentions a design that could not be read ({why}). A) I send the links or screenshots B) build from the ACs; parity not checked
{n}. Model on: {candidate} vs {candidate} ({why each}). A) {candidate} (recommended: {why}) B) {other}
{n}. Design deviation: {D-n} {frame item} vs {what the code can do}. A) follow the frame ({cost}) B) keep current behaviour C) ask the designer
{n}. Safety net or flag: the proof of {rows} needs {flag, role or tenant} in state {x}. A) use a test double, no environment change (recommended) B) change it in {environment}, your explicit yes ([R-SAFE-01]); rollback {how} C) skip those rows
{n}. Outside the project: {row} needs {producer} in state {x}, owned by {team}. A) {meanwhile handling} (recommended) B) hold G3.4 and the ship sheet until it is there C) move the row out
{n}. Spec folder: {folder} is {git-ignored | a folder the team does not commit specs to}. A) keep the acceptance specs as evidence: run from the tree, copied with their output to the run folder, not committed (recommended: {why}) B) commit them to {tracked folder}
{n}. Open decision: {question, or a risk with more than one reasonable handling}. A) {default} (recommended) B) {alternative}

Answer like "1A 2A 3A 4A". Items 1, 2 and 3 (and 4 when its rows are derived) must be A or B to proceed. On the done-check form, item 1 A or B is the route and passes as answered, and 1C stops. Any other B is applied to the sheet, which is reprinted with the changed items marked for a new A. An unanswered item from 5 on blocks only the slices that depend on it. Free text is welcome; it is recorded word for word against the item it answers.

{Written under the sheet after the answer:} Answers (G1.9): {item: answer as read}; stop_at_min {n}, from elapsed {m} plus 1.5 × the {estimate} min of item 3, rounded up; approved-files.txt holds {k} files ({label}, E-G1.9).

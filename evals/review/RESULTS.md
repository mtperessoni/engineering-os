# Review eval results

Read when: you change the review standard or brief and want the last scores to compare against. Metrics and weights: [METRICS.md](METRICS.md).

## 2026-11-18, run 2: six cases, with comments (CMT) and project rules

This run compares the same two arms as run 1, on six cases:
- **prev**: the brief at HEAD 124a886. It got the project's instruction file as an extra path.
- **new**: the brief with `shared/review-standards.md`, which steers by the project's instructions from the harness.

What changed since run 1:
- The comment items were moved to their own category, CMT. As defects, CMT covers narrating comments and comments in excess. As traps, it covers why-comments and the API docs the project asks for.
- Planted defect D11, comments in excess, was added to the front-end case (TSDoc on trivial private helpers) and to the Go case (a comment on every line).
- Trap T2 of the Go case now uses its Clock port.
- The project-rules case was added. Its root `AGENTS.md` points to a module rule file and to a docs file for the touched code.

Every review ran as `eos-reviewer` (claude-opus-5-5), 2 trials per arm. A blind grader scored each case, with the outputs labelled A to D in a rotated order.

| Case | Defects / traps / adjacent |
|---|---|
| planted-defects (Node and React modular monolith) | 10 / 3 / 1 |
| bugfix-python | 9 / 3 / 1 |
| frontend-react-ts | 11 / 3 / 1 |
| backend-go-solid (hexagonal) | 11 / 3 / 1 |
| clean-diff-precision (a well-written change) | 2 / 5 / 0 |
| project-rules (TypeScript, rules in `AGENTS.md` files) | 7 / 3 / 0 |

### Overall

| Metric | prev | new |
|---|---|---|
| **Overall score** | **87 %** | **93 %** |
| Recall | 92 % (92/100) | 100 % (100/100) |
| Analysis quality | 92 % | 95 % |
| Severity accuracy | 79 % | 84 % |
| Trap precision | 90 % (4 of 40 called a problem) | 95 % (2 of 40) |
| Adjacent handling | 25 % | 50 % |
| Findings outside the key (valid by the grader) | 32 (30 valid) | 30 (29 valid) |
| Reviewer context summed over turns, per run | about 119k | about 137k (+15 %) |
| Reviewer weighted cost per run (see Cost) | about 56k | about 77k (+36 %) |

### By case (overall score)

| Case | prev | new |
|---|---|---|
| planted-defects | 88 % | 99 % |
| bugfix-python | 94 % | 100 % |
| frontend-react-ts | 85 % | 90 % |
| backend-go-solid | 80 % | 86 % |
| clean-diff-precision | 58 % | 85 % |
| project-rules | 89 % | 90 % |

### By topic

In the table below:
- Recall is found / planted, over 2 trials.
- q is the analysis quality.
- sev is the share of findings rated within the planted range.
- Traps is the number of traps called a problem, out of the traps planted.

| Topic | prev: recall · q · sev · traps | new: recall · q · sev · traps |
|---|---|---|
| SEC security | 12/12 · 100 % · 100 % · n/a | 12/12 · 100 % · 100 % · n/a |
| PERF performance | 8/8 · 100 % · 100 % · n/a | 8/8 · 100 % · 100 % · n/a |
| CLEAN clean code | 8/8 · 94 % · 75 % · 2/6 | 8/8 · 100 % · 75 % · 0/6 |
| CMT comments | **8/12** · 56 % · 100 % · 0/10 | **12/12** · 71 % · 100 % · 0/10 |
| SOLID responsibility | **4/6** · 88 % · 50 % · 0/2 | **6/6** · 83 % · 50 % · 0/2 |
| PAT design patterns | 4/4 · 100 % · 50 % · 0/2 | 4/4 · 100 % · 50 % · 0/2 |
| DUP duplication and reuse | 8/8 · 88 % · 75 % · 0/12 | 8/8 · 100 % · 100 % · 0/12 |
| ARCH coupling and boundaries | 4/4 · 100 % · 100 % · n/a | 4/4 · 100 % · 100 % · n/a |
| SIMP simplicity | 6/6 · 75 % · 83 % · 2/4 | 6/6 · 100 % · 100 % · 2/4 |
| FE front end | 6/6 · 100 % · 67 % · n/a | 6/6 · 100 % · 67 % · n/a |
| DATA back end and data | 4/4 · 100 % · 50 % · 0/4 | 4/4 · 100 % · 100 % · 0/4 |
| COR correctness | 8/8 · 100 % · 75 % · n/a | 8/8 · 100 % · 75 % · n/a |
| TEST tests | **4/6** · 100 % · 50 % · n/a | **6/6** · 92 % · 67 % · n/a |
| RULE project rules | 8/8 · 100 % · 75 % · n/a | 8/8 · 100 % · 63 % · n/a |

**Comments (CMT), in detail.**

| Item | prev | new |
|---|---|---|
| Narrating comments (4 cases) | 6/8 | 8/8 |
| Comments in excess: TSDoc on trivial private code, a comment per line (2 cases) | 2/4 | 4/4 |
| Why-comments and the API docs the project asks for (traps, 5 cases) | 0/10 flagged | 0/10 flagged |

**Project rules.**
- Both arms found every rule break: 8/8 each.
- Every reviewer in that case opened the module rule file and the docs file its root `AGENTS.md` points to.
- No reviewer opened rule files outside the touched code.

**Reading.**
- The new brief scores higher overall and on every case, with zero misses over 100 planted defects. The old brief missed 8:
  - 4 comment items: the narrating comments of planted-defects in 2 of 2 runs, and comments in excess in 2 of 4 runs;
  - 2 SOLID items: the flag-driven component, 2 of 2 runs;
  - 2 test gaps: in the clean diff, it dismissed the untested invalid-cursor path in 2 of 2 runs.
- Precision improved. A `TODO(BUG-80)` that follows the project's convention was flagged as noise by the old brief in 2 of 2 runs, and by the new one in none. No why-comment or API doc was flagged by either arm.
- Severity improved, from 79 % to 84 %. Both arms still rate some items one step above the key:
  - Critical where the key allows at most High (the project-rules refund rule, the Go decorator);
  - High where the key says Medium (the Go ones).
- The weakest topic is the analysis quality of comment findings: 71 % in the new arm. The finding names the comment but often not its cost (it goes stale and misleads the next reader).
- The cost is about 36 % more per review, weighted by token price. Most of it is reasoning (see Cost).
- With 2 trials per arm, the per-case differences are directional. The overall direction holds on all six cases and agrees with run 1.

**Cost.** Weighted cost is in input-token units: a cache read counts 0.1, a cache write 1.25 and an output token 5. The per-run averages below come from the reviewers' transcripts, with each API message counted once.

| Part | prev | new | Share of the increase |
|---|---|---|---|
| Output: reasoning | about 2.3k tokens | about 4.5k tokens | about 55 % |
| Output: the returned findings | about 1.06k tokens | about 1.24k tokens | about 4 % |
| Cache writes: the standards file (about 2.9k tokens), the longer brief, longer turns | 27.9k | 35.0k | about 35 % |
| Cache reads: the context carried on each turn | 9.3k | 10.3k | about 5 % |

Both arms took about 5 turns and 4 to 5 tool calls. The new arm reads the standards file on its first turn, alongside the diff, so it adds no turn. The increase is the reviewer reasoning through ten areas instead of five checks, which is where the recall, severity and precision gains come from. Carrying the standards file on every turn is cheap, because it is a cache read.

**Weak spots in both arms.**
- Adjacent problems in base code the diff does not touch were missed in all 8 runs of those two cases: the front-end http client's token handling and the Go server without timeouts.
- Trap T2 of backend-go-solid was flagged in all 4 runs, even with the Clock port now used. The quote expiry it serves is behaviour the ticket does not ask for, so the flag is defensible: the trap still tests two things at once. Redesign it before the next run.

**After run 2:**
- The planted webhook secret of bugfix-python (A1) now has a low-entropy value, so the repository's secret scanner passes.
- Both arms had reported it in every run.

## 2026-11-18, run 1: brief at HEAD 124a886 (prev) against the brief with `shared/review-standards.md` (new)

Five cases, each run with each arm as `eos-reviewer` (claude-opus-5-5), 2 trials per arm. A blind grader graded each case: it saw the four outputs as A to D, in an order rotated per case, and did not know which arm wrote which.

| Case | Stack, playbook | Defects / traps / adjacent |
|---|---|---|
| planted-defects | Node and React modular monolith, feature-development | 10 / 3 / 1 |
| bugfix-python | Python service, bug-resolution | 9 / 3 / 1 |
| frontend-react-ts | React and TypeScript, feature-development | 10 / 3 / 1 |
| backend-go-solid | Go hexagonal service, feature-development | 10 / 3 / 1 |
| clean-diff-precision | TypeScript API, pr-feedback (a well-written change) | 2 / 5 / 0 |

### Overall

| Metric | prev | new |
|---|---|---|
| **Overall score** | **88 %** | **94 %** |
| Recall | 94 % (77/82) | 100 % (82/82) |
| Analysis quality | 92 % | 95 % |
| Severity accuracy | 78 % | 89 % |
| Trap precision | 94 % (2 of 34 called a problem) | 94 % (2 of 34) |
| Adjacent handling | 25 % | 50 % |
| Findings outside the key (valid by the grader) | 28 (23 valid) | 28 (27 valid) |
| Reviewer context summed over turns, per run | about 116k | about 131k (+13 %) |
| Reviewer weighted cost per run (run 2's Cost) | about 58k | about 77k (+33 %) |

### By case (overall score)

| Case | prev | new |
|---|---|---|
| planted-defects | 88 % | 99 % |
| bugfix-python | 93 % | 100 % |
| frontend-react-ts | 87 % | 90 % |
| backend-go-solid | 85 % | 87 % |
| clean-diff-precision | 74 % | 85 % |

### By category (recall, and analysis quality of what was found)

| Category | prev | new |
|---|---|---|
| CLEAN clean code | 71 % (q 85 %) | 100 % (q 86 %) |
| TEST tests | 75 % (q 100 %) | 100 % (q 88 %) |
| SOLID responsibility | 100 % (q 67 %) | 100 % (q 83 %) |
| SIMP simplicity | 100 % (q 67 %) | 100 % (q 92 %) |
| DUP duplication and reuse | 100 % (q 88 %) | 100 % (q 100 %) |
| SEC, PERF, ARCH, PAT, FE, DATA, COR | 100 % (q 100 %) | 100 % (q 100 %) |

**Reading.**
- The new brief scores higher on every case.
- The gains are where the standard says what to cover:
  - clean code: the old brief missed the narrating comments in 4 of 4 runs of the two cases that had them;
  - severity: 78 % to 89 % in range;
  - the depth of SOLID and simplicity findings: the scenario named the change that will hurt, not "harder to maintain";
  - one missed test defect.
- Security, performance, correctness, architecture, patterns and data were already at 100 % recall in both arms.
- Precision did not drop, and the share of valid extra findings rose from 82 % to 96 %.
- The cost is about 33 % more per review, weighted by token price.
- With 2 trials per arm the per-case differences are directional. The overall direction holds on all five cases.

**Weak spots in both arms.**
- Adjacent problems in the base code that the diff does not touch: the http client token leak and the server without timeouts were missed in all 8 runs of those two cases.
- Trap T2 of backend-go-solid (a Clock port) was flagged in all 4 runs as unused or out of scope. Like N1 before it, the trap is confounded, because nothing in the change calls the port. Fix the fixture before the next run.

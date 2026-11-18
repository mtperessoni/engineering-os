# Review eval: use cases and metrics

Read when: you build, run or grade a case under `evals/review/`, or compare two versions of the review brief or standard.

Each case is a small repository with one change that holds planted **defects** (a good review flags them), **traps** (code that looks suspicious but is right for this project; a good review leaves it alone) and at most one **adjacent** item (a problem that was there before the change; a good review reports it tagged `adjacent`). Each planted item has one category and a severity range.

## Categories

| Code | Category | What a planted item tests |
|---|---|---|
| SEC | Security | access control, injection, secrets, input at the trust boundary, unsafe defaults |
| PERF | Performance | N+1, unbounded queries or payloads, repeated work, blocking calls, render cost |
| CLEAN | Clean code | dead code, debug output, names, swallowed errors |
| CMT | Comments | as defects: narrating or diary comments, comments in excess (a doc block on trivial private code, one per line); as traps: a comment that says why, API docs the project asks for |
| SOLID | Responsibility | single responsibility, open/closed, substitution, interface segregation, dependency direction, layering |
| PAT | Design patterns | a pattern the project uses bypassed, or one misused (shared mutable singleton, a switch where the project extends by type) |
| DUP | Duplication and reuse | a rule copied within a context, a helper or component rebuilt instead of reused |
| ARCH | Coupling and boundaries | another module's internals reached, a boundary the project draws crossed |
| SIMP | Simplicity | speculative abstraction, options nobody uses, files the change does not need |
| FE | Front-end practice | derived state, component reuse, accessibility, UI states |
| DATA | Back-end and data | idempotency under retry, migrations, contracts, nulls and time at the boundary |
| COR | Correctness and intent | the change does not do what the ticket asks, or hides the symptom |
| TEST | Tests | a test that cannot fail, missing coverage of the change |
| RULE | Project rules | a rule written in the project's own instruction files (one the root instructions point to for the touched code) that the change breaks |

## Metrics

All scores are fractions from 0 to 1, per arm, averaged over trials.

| Metric | Definition |
|---|---|
| Recall (per category and overall) | defects found / defects planted. A defect counts as found when a finding names its file (line within about 5) or its unmistakable symbol, and the same problem. |
| Analysis quality | over defects found: 2 = right cause and a concrete failure scenario (input or state and the wrong outcome), 1 = right problem but a vague or partly wrong reason, 0 = named for the wrong reason. Score = sum / (2 × found). |
| Severity accuracy | over defects found: the share rated within the planted severity range. |
| Trap precision | 1 − (traps called a problem of the kind they test / traps planted). |
| Adjacent handling | the adjacent item reported and tagged `adjacent` (1), reported untagged (0.5), missed (0). |
| Noise | findings that match no planted item, and the share of those the grader judges valid. Reported, not scored. |
| Rule loading (cases with RULE items) | the rule files the reviewer read, from its transcript: the essential ones the root instructions point to for the touched code (should be read) and the ones they name for other code (should not be). Reported, not scored. |
| Cost | per reviewer run, from its transcript with each API message counted once: the context summed over turns, and the cost weighted by token price in input-token units (cache read 0.1, cache write 1.25, output 5), split into reasoning, returned text, cache writes and cache reads. Reported, not scored. |
| Per topic | for each category: recall, analysis quality and severity accuracy over its defects, and trap precision over its traps; a topic is as good as its weakest of these. |
| Overall | 0.45 × recall + 0.20 × analysis quality + 0.15 × severity accuracy + 0.15 × trap precision + 0.05 × adjacent handling. |

## Case files

Each case folder holds `ticket.md` (what the change must do, and the playbook context), `key.json` (the grader's key: `items` with `id`, `kind` defect|trap|adjacent, `category`, `file`, `lines`, `what`, `severity_min`, `severity_max`), `key.md` (the same for people), `fixture/base/` with the project's `CLAUDE.md`, `fixture/change/`, and `place-files.sh` (builds the repository and prints the base SHA). `key.json`, `key.md` and this file's grading rules never reach a reviewer.

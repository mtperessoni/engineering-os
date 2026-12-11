# S2a cuts by class

One line per cut class per file. Classes: restated (a rule or another file says it), history (narrative; a short origin tag kept), dead (says nothing a run acts on), moved (same text, read on its trigger), aligned (behaviour brought in line with slice S1's working defaults).

| File | Class | Count | What |
|---|---|---|---|
| `playbooks/_shared/run-contract.md` | moved | 5 sections | §1a, §1b, §2d to `run-setup.md`; §4b and §4e (with the ledger kinds table, Layout, Complete and current detail) to `run-records.md`; §6a to `run-clock.md`; pointer headings kept for §1a, §2d, §4e, §6a, which phase tables cite |
| `playbooks/_shared/run-contract.md` | restated | 3 | the 15-minute progress print (working defaults §1); the adapter's contents (the adapter file); the recipe self-example |
| `playbooks/_shared/run-contract.md` | history | 2 | "record calls were 40% of a run's tool calls"; the merge-tip incident reduced to its reason |
| `playbooks/_shared/run-contract.md` | dead | 2 | the "later in this file" contents line; the §6a pointer list inside §6 |
| `playbooks/_shared/run-clock.md` | aligned | 1 | reaching `stop_at_min` is a progress-line note, not a stop |
| `playbooks/_shared/exceptions.md` | aligned | 1 | `X-BUDGET` time: no stop, a progress-line note; context handoff kept |
| `playbooks/_shared/exceptions.md` | history | 1 | "Replaces run-contract v0.2 §8 … branching-and-exceptions §4, §9, §10" |
| `playbooks/_shared/exceptions.md` | restated | 1 | R-DEL-03 beside R-SCOPE-03 (merged) |
| `playbooks/_shared/hyper.md`, `qa.md` | aligned | 1 each | the 1.5× stop is a progress-line note |
| `playbooks/_shared/ac-verify.md` | history | 5 | incident narratives (server restarts, lost batches, minutes, double runs, commits after QA) cut to an origin tag |
| `playbooks/_shared/ac-verify.md` | dead | 2 | "the one place for these equalities" (an author note); the pre-plan-066 `AC-n.k` explanation shortened |
| `playbooks/_shared/workspace.md` | history | 3 | `(plan 067)`, `(plan 079)` on definitions; the 2026-12-08 stack narrative cut to its tag |
| `playbooks/_shared/workspace.md` | dead | 1 | "its §2 holds the bindings and their defaults" (wrong since the split) |
| retired IDs in text this slice wrote or moved | aligned | 9 cites | R-AGT-01/02, R-CTX-01, R-PROG-01, R-LEARN-01, R-DEL-02, R-DEL-03, R-REV-01 cap now cite `docs/standards/working-defaults.md` §1 to §5 |
| `docs/standards/playbook-authoring/*`, `eval-types.md` | reconciled | 9 files | phase table, phase files and numbered steps no longer required; know-how lines with conditions; phases as headings |

Kept: every proof bar, hard limit and tool format. Restored after a test showed it was behaviour: the main thread's `eos-main-tier` line in contract §1.

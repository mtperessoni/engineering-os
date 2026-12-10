# Plan 081: lighter runs: the main thread's model, briefs and start records by tools, a shorter start, fewer record calls

Status: approved by the owner on 2026-12-10 on the decision sheet of the plan 080 session ("Perfeito, mas termine de implementar o que não depende da gente como reduzir chamada de registros e o que ficou pendente"). Size L ([R-DEL-05]).

**Request** (Portuguese, translated): go ahead with every optimization that does not depend on the owner, record-writing calls first, and what plan 077 left pending.

## Why

- **The main thread is most of the money and runs on the deep tier** (confirmed): 64 to 72 % of a bug run's money (plan 075); the deep tier in 19 of 22 December runs, while the profile names the balanced tier (plan 075 log, 2026-12-10). Plan 065 Q4 left open whether a playbook's `model:` frontmatter holds across an owner turn and a compaction.
- **Record calls are about half the main thread's calls** (confirmed, derived metrics of the bug runs of 2026-12-07 and 2026-12-08, before plan 077): 109 of 226, 130 of 256, 112 of 252, 111 of 274; 81 of 83 run files written by the model. Which calls they are is not derived yet.
- **Plan 077 left three of its audit's proposals open** (`changes/077-audit-signals-token-cuts/audit/token-spend.md` §7): briefs rendered by a tool (3), start records by tools (5), and the start contract core at about 1,800 words (4; reached 3,900).

## Slices

1. **F1 Model in the playbook.** Measure whether a skill's `model:` frontmatter sets the main thread's model on its turn, after a later owner turn and after a compaction. If it holds, the three playbooks declare the balanced tier; if not, the launcher stays the way, documented once.
2. **F5 Record calls.** Classify the main thread's record calls of the December runs by kind (tool, run-folder path pattern, ledger subcommand; no content), map each kind to the step that asks for it, and cut or move to a tool what restates a tool or could be batched. Tools first, test first.
3. **F2 Briefs rendered by a tool.** A tool fills a brief's slots from the run state and bindings, writes it to the run folder, refuses an unfilled slot, and prints only the slots it could not fill and the Return line; the main thread no longer reads a whole brief.
4. **F3 Start records by tools.** `ledger.mjs` writes the bindings with their sources, the main checkouts' snapshot, and `stop_at_min` from the estimate; the close compares the snapshot.
5. **F4 Start contract core.** What F2 and F3 now do leaves the core; the rest is read on its trigger, every anchor kept.

## Done when

1. A recorded measurement shows the main thread's model after the skill's turn, an owner turn and a compaction, and the mechanism it supports is in place.
2. The main thread's record calls are classified by kind with their counts, and every cut kind has a tool or text change with a test that fails at the base.
3. In the three playbooks the main thread reads no whole brief; bindings, snapshot and `stop_at_min` are written by tools; words printed per phase measured before and after.
4. The full suite has no failure the baseline lacks, and one independent review of the combined diff leaves no Critical or High open.

## Out of scope

A fast lane by size and narrower subagent reads (they change behaviour; after field data); merging the guard hooks ([R-SAFE-01]); `review-standards.md` and the review brief (owner memory: review cost accepted); any proof bar.

## Log

- 2026-12-10: plan approved.
- 2026-12-10: F1 done. A probe skill with `model: haiku`, run in a session launched on Sonnet: the skill's turn ran on Haiku, the next owner turn on Sonnet, and the turn after `/compact` on Sonnet (transcript read, confirmed). The frontmatter does not hold across an owner turn, so the playbooks declare no model; the launch choice is stated once in `docs/architecture/agents-and-orchestration.md` (installed agents paragraph). Plan 065 Q4 is answered. The owner's action stays: the balanced tier at launch for playbook sessions.
- 2026-12-10: F5 measured (`measure/record-calls.md`): 590 main-thread record calls in 6 sessions of the December bug and ticket-test runs, classified by kind; ranks 1 to 8 estimated at 27 to 36 calls per run (probable). The owner's read of project `a`'s run metrics and transcripts for this (kinds and path patterns only) was asked in the session (R-PROJ-01).
- 2026-12-10: F2 done (`measure/f2-briefs.md`): `tools/run-state/brief.mjs render`; the convention once in `_shared/subagents.md` §4d; words printed over 14 dispatch phases 33,464 to 22,179 (-33 %, confirmed). `review-brief.md` was edited for who reads and renders it only; its review text block is unchanged (an exception to the out-of-scope line, which meant the review's content).
- 2026-12-10: F3 done (`measure/f3-records.md`): `append` stamps `stop_at_min`; `ledger.mjs snapshot` writes `E-S5` and `E-S5-<n>`. Bindings by a tool (Done when 3, audit proposal 5): not done. Plan 077 slice 4 already removed the hand-written bindings list; what remains is the defaults-taken line of the go-ahead, which a tool would save no call on (probable). Done when 3 is met for briefs, snapshot and `stop_at_min`, not for bindings.
- 2026-12-10: F5a and F5b done (`measure/f5-records.md`): full `--help` usage in the three run-state tools and exact command lines in the phase steps; `append --batch` from several sources; the investigate-brief check inside `append`; SHA filled from git; `agent_id` on the step line instead of the ID file; the status printed after each append and by `ledger.mjs open`; read-backs only when a sheet quotes them; the collect classifier no longer counts suite runs, map reads and tool-source reads as records. About 25 to 30 record calls per run removed together (probable, record-calls.md estimates). Rank 7 (`append --sheet`) not built: a sheet is prose the model writes ([R-EDIT-01]).
- 2026-12-10: F4 done (`measure/f4-contract.md`): the start core 4,218 to 3,896 words; S0 loads FD 5,012 to 4,690, BR 5,736 to 5,414, TT 4,270 to 3,958. The rest is the ledger kinds table and the field formats the appends validate (EFF-05), kept.
- 2026-12-10: full suite 2,881 tests, 0 failures (baseline at 3f4908c: 2,845, 0 failures). Review 1/5 (independent, deep tier): 0 Critical, 0 High, 4 Medium, 5 Low; the code findings go to one fix round with tests, F4 and F9 are these log lines.
- 2026-12-10: review fix round: the seven code and text findings fixed with tests (hyper pass order stamps `stop_at_min`; `baseline` and `evidence` no longer SHA-filled; `agent_id` on the return's step line; `--help` exit codes; absolute and round-named brief paths checked, a missing investigate brief refused; a hand-written `E-S5` makes the first tool snapshot `E-S5-<n>`, so evidence IDs stay unique; the classifier matches only Core's tools). No Critical or High was open, so no recheck round (R-REV-01).
- 2026-12-10: leftovers done on the owner's "termine tudo que ficou pendente commite e instale". Binding defaults by a tool (`ledger.mjs defaults <run>`, `tools/run-state/defaults.mjs`; §2d, p0-start step 3 and the go-ahead line cite it), so Done when 3 is now met in full; ticket-tester's fix sheet re-stamps `stop_at_min` from its own estimate; rank 7 done as text, not as a tool: the run contract's **Calls** bullet puts a gate's files and its append in the same response, append last (calls of one response cost one model turn; `append --sheet` would save no turn more); the review-fix tests strengthened (each seen failing against the old code or a mutant); `changes/036-lean-run-records/measure.mjs` matches today's run names. Not done, by decision: a tool that prints the ledger formats so the kinds table could leave the start core: the table would then enter context as tool output, or the first append of each kind would be refused and retried, so no saving (probable).
- 2026-12-10: review of the leftovers 1/5 (independent, deep tier): 0 Critical, 0 High, 1 Medium, 5 Low, all fixed: `defaults` takes checkouts only from the project passed, tested in the shape p0-start runs; the ticket-tester-only guard of the fix restamp tested; §2d says `pr_base` is never guessed (`unknown`, the go-ahead asks) and which bindings the tool covers; the example go-ahead in the tool's printed form; the fix estimate kept under `fix_estimate_min` so `estimate_min` stays the scope estimate.

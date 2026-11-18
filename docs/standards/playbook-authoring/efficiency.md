# Efficiency of a skill or playbook

> Load this when you write, change or audit a skill or playbook, or when one runs slow, spends too many tokens, or stops the owner too often. Each lesson was paid for on a run or found by an audit; the budgets themselves are in [context-loading §1](../../architecture/context-loading.md#1-loading-tiers-and-budgets).

**The cost model.** Every call re-reads the whole context. On the first bug-resolution field run, 98.9 % of its 41.2M tokens were re-read context: 162 calls at 252k on average (plan 020). So a run's cost is its calls times what it keeps in context, and each lesson below cuts one of the two.

## What it keeps in context

| ID | Lesson | What it cost | Held by |
|---|---|---|---|
| EFF-01 | `SKILL.md` is an index with a "Read on entry" column; a phase's file is read when the phase starts | bug-resolution read 15.4k tokens at the start, 5.2k after; feature-development 15.9k, 3.4k after | `tools/playbooks/budget.test.mjs` |
| EFF-02 | Noisy work runs in one subagent that returns 15 lines: mapping, reproduction loops, writing and chasing e2e specs | The reproduction loop in the main thread cost about 15 % of a run (probable) | Review of the skill |
| EFF-03 | Command output goes to a file; only the summary and the failures come back | A test run's output would stay in context and be re-read on every later call | [R-OPS-02] |
| EFF-04 | Read only what a step needs from a ticket or host; a later check of the ticket reads its status and last update, never the whole of it | Audit of feature-development, not measured | Review of the skill |
| EFF-05 | Give a tool's field and target formats where the step uses them | Found by a replay: a refused append means a retry at full context | Replay of the ledger lines |
| EFF-21 | A command prints its own summary, so nothing reads its output back | Reading a run's own evidence back took 12 % to 21 % of the tokens of four audited ticket-tester stretches (plan 034; by command pattern, probable) | [Run contract §4b](../../../playbooks/_shared/run-contract.md) |
| EFF-22 | Late work never lands on a long context: a fix, a continuation or a re-test runs in a subagent or a fresh session | A continuation begun at 212k and a fix begun at 301k: an estimated 44 % and 70 % of their cost was that excess (plan 034) | Run contract §4b; `ticket-tester` P6 |
| EFF-23 | Before trimming documents, classify the calls: find what the tokens pay for | Proofs were 17 % to 26 % of a test run's tokens and playbook documents about 10 %; reading, evidence and sheets around them were the rest (plan 034, probable) | Audit method, below |
| EFF-24 | A subagent gets a restricted type, and a ceiling past which a new one continues from a file | Of 427 measured subagents, the 19 % over 200k held 56 % of 1.72B tokens; first turn 10k and 15k on `eos-reviewer` and `eos-executor` in Core, and on a client repository about 25k on a read-only type against 62k on `general-purpose`; an editing subagent reads a median 57k over 11 calls before its first edit or test; replayed delegation without these saved nothing (−4 to +11 % tokens) | [Run contract §4b](../../../playbooks/_shared/run-contract.md); [R-AGT-02]; `tools/playbooks/bug-resolution-skill.test.mjs` |
| EFF-25 | A subagent's cache lasts 5 minutes: it never waits longer than that between calls, and long waits belong to the main thread, whose cache lasts an hour | 24 of 30 subagent gaps over 5 minutes missed the cache (about 2 % of subagent cost) | Run contract §4b |
| EFF-28 | Write the story once: the sheet or `report.md` holds it, and a message points to it instead of restating defaults, not done and claims | A bug run told the same facts in go-ahead, ship, report, final message, PR body and ticket comment (plan 036) | `tools/playbooks/lean-records.test.mjs` |
| EFF-26 | Before tuning context, split the wall clock by what the run waits for | On three bug runs, tests took 36 to 78 % of the time and the model 16 to 33 %, yet a good spec run takes about 2 minutes: the time went to writing specs blind, hunting data, cold servers and a suite that found nothing. Compacting at 200k changed no wall time | `bug-resolution` P1, P5, P6; `tools/playbooks/bug-resolution-skill.test.mjs` |
| EFF-34 | A phase's tier follows its work: deep where it reasons from ambiguity (diagnosis, plan, review), balanced where an approved sheet settles it (fix, review fixes, checks, specs), and that work runs in a subagent so it starts short. With the executor, feature-development's e2e and ticket-tester's proof moved to the balanced tier, and feature-development's build with plan 057 (it was 19 % of a feature run's cost, 91 % of it deep); a dispatch that reasons from ambiguity passes the deep tier (bug-resolution's investigation, feature-development's map, ticket-tester's fix, pr-review's reader). The return is already the subagent's last message only; the leak is the records the main thread opens after it | On 2026-11-09, 97 % of $338 was the deep tier; bug-resolution's fix, review and verification phases ran on the main thread at 250k to 330k a call; returns averaged about 270 tokens, while the main thread opened about 106k of records after its dispatches and re-read about 134k of process files after compactions (transcripts, probable). Pilot: kept when three bug runs beat that day's cost for P4 to P6 with no more review rounds or High findings | [R-AGT-03]; `agents/eos-*.md`; `tools/playbooks/bug-resolution-skill.test.mjs` |

## What it calls

| ID | Lesson | What it cost | Held by |
|---|---|---|---|
| EFF-06 | Records ride on the command that does the work (`--batch`, a quoted heredoc), never in a call of their own, never as inline JSON | 30 calls that only recorded: about 22 % of a run; inline JSON broke quoting and forced late lines | [Run contract §4b](../../../playbooks/_shared/run-contract.md) |
| EFF-07 | Every SHA comes from git in the same command, never typed | A typed SHA named the wrong folder, and the first full suite never ran | Run contract §4b |
| EFF-08 | Prove once, at the end. Never run the same proof before and after review when the commit has not moved | A two-PR pr-feedback run: fixes done at minute 24 of 54; e2e, suite and review changed one line afterwards | Review of the skill |
| EFF-09 | The full suite runs once at the HEAD that ships, detached, with no dev server or e2e beside it, and only its failures rerun at the base | A whole-suite baseline overlapped the e2e (23 min); a saturated machine failed a server (10 min); two baselines died with the session | [Workspace §3](../../../playbooks/_shared/workspace.md) |
| EFF-10 | A late fix reruns what it can reach, and returns to review only when it touches auth, permissions or data writes, or is large. No rule may send a run from verification back to review and back again | The loop was found in feature-development before its first run: every failure would repeat review, proof and suite | Review of the skill |
| EFF-11 | Review stops at the first round with no Critical or High, under a low limit; a cosmetic fix asks for no new round | A chain of cosmetic rounds delays the ship sheet | [R-REV-01] |
| EFF-27 | Record only what the ledger and state lack: one `E-<gate>-snap` per sheet carries the time and the outward count; a deterministic check (labels, render) gates the printing and records nothing | About 20 of 70 evidence lines of one bug run were stamps, each with its own file; ledger calls and run documents were 16 % and 19 % of four runs (plan 036, probable) | `tools/playbooks/lean-records.test.mjs` |
| EFF-12 | Count what one row costs before requiring proof per row | The old feature template's own example had 10 acceptance rows and 6 design rows for one ticket, each with its records; not measured | Review of the skill |

## How it treats the owner

| ID | Lesson | What it cost | Held by |
|---|---|---|---|
| EFF-13 | Run on its own between its stops. When something blocks or is in doubt, ask at once instead of taking a random path; never assume what is not confirmed; what a command or file shows needs no question | The owner's instruction, 2026-11-08 | `SKILL.md` of feature-development |
| EFF-14 | Check what only the owner can give before a long step starts, by name and never by value | Without it, an approved plan stalls at the first browser run | Pre-flight in bug-resolution; Map in feature-development |
| EFF-15 | Wait for background work in the same turn. A message that only reports progress asks nothing | A turn ended while a suite ran: 2 extra owner turns, about 6 idle minutes | Run contract §4b |
| EFF-16 | An answer is applied and the run goes on; no reprint for a new yes, no stop for a file the change needs | Audit of feature-development: each B cost a whole sheet and a turn | Review of the skill |
| EFF-30 | Ask a thing once: a PR asked for at the go-ahead runs at ship when the proof is green, a branch the host moved is merged and verified, a validation with nothing to choose is a status | On 2026-11-09 three runs asked again for a PR already asked for (one waited 5 h), one push waited 2 h on a merge question, a validation stop cost 11 min | `shared/sheets.md` §5a, `shared/outward.md` §4, Validate in feature-development; `tools/playbooks/run-stops-and-trees.test.mjs` |
| EFF-31 | The ship sheet and the final message open with the verdict: safe to ship and why, ACs confirmed against probable, side effects checked and not checked | About 8 owner turns of "estamos seguros?" on one day, across 5 tickets | `assets/ship.md` of both playbooks, `shared/final-message.md` |
| EFF-32 | The machine is shared: a run keeps its worktrees until the merge, never touches a service another session uses, and waits for a held port before asking | A subagent's forced worktree removal emptied the shared `node_modules` and blocked two runs; a held port 3000 left two runs without their PR; a subagent stopped the machine's `redis` (2026-11-09) | `shared/workspace.md` §2a step 5 and §3 item 8, `agents/eos-executor.md` |

## How it is built

| ID | Lesson | What it cost | Held by |
|---|---|---|---|
| EFF-17 | A template and its example pass the checks they are held to | The label check failed on every go-ahead's own Slices line | `tools/run-state/checks.test.mjs` |
| EFF-18 | A rule every run needs lives in the shared contract, not in one playbook's text | The fixes of plan 020 reached only bug-resolution; the next playbook audited had none of them | Run contract §4b |
| EFF-19 | Prefer the smallest record that does the job: a skill that needs none keeps none | A pr-feedback run took 54 min and 44.5M tokens with nothing posted | [Taxonomy](../../architecture/taxonomy.md) |
| EFF-20 | Audit a skill against this page before its first use, and measure it with an eval | feature-development carried every cost above into its first version | The debt list below |
| EFF-33 | Store what holds value, never raw output: a run keeps each command's summary, its raw output and traces live in a temporary folder, and a merged ticket's runs keep only state, ledger, report and AC matrix | Raw output was 93 % of eight runs' bytes and 217 of the 228 MB of one project's tickets; of about 1,200 reads of run files, none by a later ticket session touched raw output (plan 039) | Run contract §4b; `housekeeping` C8 to C10, `tools/housekeeping/prune.mjs` |
| EFF-29 | An audit ends in a rule only after it checks this table and replays the effect on the transcripts; a new rule brings a measured gain of about 10 %; size is a target ([context-loading §1](../../architecture/context-loading.md#1-loading-tiers-and-budgets)), never a reason to cut a rule | The first proposals of one audit were already EFF-22, EFF-24 and EFF-25, and their replay gave 2 % to 9 %; the run contract grew 20 % in one day while tokens per bug stayed above the 19.2M baseline (plan 036); the byte ceilings that followed forced cuts of behaviour, such as plan 058's host-sync marker (plan 059) | review against this table; the contract's size reported by `tools/playbooks/budget.test.mjs` |

## The debt

`tools/playbooks/budget.test.mjs` fails on a skill that declares no reads, and on a reference or shared file that does not say when to read it. It reports each skill's start and pre-gate load against the targets of [context-loading §1](../../architecture/context-loading.md#1-loading-tiers-and-budgets). The debt list is empty since plan 034, and a new skill declares its reads from its first version.

A skill split into phase files keeps its `## S0` and `## P<n>` headings and a numbered line per step in `SKILL.md`: the cockpit draws a run's lanes from them (`tools/cockpit/sources/core.mjs`), and `tools/playbooks/split-skills.test.mjs` holds each step in its lane.

## Auditing a skill

Measure from the transcripts of its real runs, not from a run's stored window: a run that never closed absorbs later sessions, and one whose state went stale loses its end. Keep to the session that ran the skill, between its start and its hand-back, and check the skill's version at that time. Then give every call one class (proof, reading, evidence read-back, sheets, records, edits): only that says what a cut would save. `changes/036-lean-run-records/measure.mjs` does it per session, cost included. Count cost, not tokens: re-reads are 95 % of the tokens but about 30 % of the cost, beside output (hidden thinking most of it) and cache writes. Before proposing a change, find its row above and replay it on the same transcripts (EFF-29).

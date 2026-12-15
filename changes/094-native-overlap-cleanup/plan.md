# Plan 094: remove what overrides or repeats Claude Code's own behaviour

Status: S1, S2 and S4 built, 2026-12-15, on the owner's request to run the cleanup (D1 to D3 taken as recommended); S3 (the eval) is not run, see the Log. Size L ([R-DEL-05]: two slices, and the run-affecting lines need an eval). Estimate: 200 minutes (S1 35, S2 55, S3 90, S4 20; probable: starting values of `playbooks/_shared/estimating.md` §2).

**Request** (Portuguese, translated): "The cases where we override something of Claude Code, or add context about something it already does: run one last layer of review and create a plan for us to clean up and remove all of it."

This plan owns every native-overlap item. Plan 092 found two of them (its S0 (b) and D5) and moves them here, so each item has one home ([R-SSOT-01]).

## How the findings were reached

1. The native behaviour was read in the official Claude Code docs on 2026-12-15 (skills, context window, tools reference, hooks, permissions, sessions, memory, sub-agents) by one research agent, with a URL for each answer. The answers came through a summarizing fetch, so wording that a change rests on is rechecked on the page in S1.
2. This session searched the corpus by topic and found two overlaps (plan 092).
3. **The last review layer:** one independent reader swept the corpus a team installs (12 playbooks, `_shared/`, the rule pack, `working-defaults.md`, `context-loading.md`, `outcome-contract.md`, `agents/`, the description checks of `check.mjs`). It had the native list and the two claims to verify, but not this session's reasoning. It was told to flag only text that adds nothing beyond the native mechanism, and never text that is stricter. Its table, with every quote and the candidates it rejected, is `measure/native-review.md`.
4. This session rechecked each finding at its line on `a0b3c7a`. One finding moved from duplicate to override (#3).

## Findings

Classes: **OV** the text makes the model do work the harness already does, or contradicts it; **DUP** it restates native behaviour and adds no project constraint; **MOOT** it targets a mechanism that cannot fire, given how the skills ship.

| # | Where | Class | Text | Native behaviour (docs) | Change | Label |
|---|---|---|---|---|---|---|
| 1 | `playbooks/_shared/run-records.md:17` | OV | "After a compaction, read again `SKILL.md` and the current phase's file." | After compaction each invoked skill is re-attached (first 5,000 tokens). Every team `SKILL.md` body is 784 to 3,607 tokens (bytes ÷ 4) | Keep only "read again the current phase's file": the harness does not bring a reference back | Confirmed |
| 2 | `agents/eos-executor.md:17`, `agents/eos-investigator.md:17` | OV (moved from DUP) | "read it with the Read tool: a `cat` or `grep` does not count, and the edit is refused" | Edit needs a prior read on older models; `cat`, `grep` and `head` of that one file count, a partial read does not; newer models may edit an unread file | Delete the sentence. The harness refuses the edit and says why, and the sentence states the rule wrongly | Confirmed against the docs summary; the page wording is rechecked in S1 |
| 3 | `docs/standards/working-defaults.md:45` | DUP | "independent tool calls together" | The harness's own prompt asks for independent calls in parallel | Delete the four words; the rest of the sentence (ranges, a text snapshot before a screenshot) is project-specific and stays | Probable (the harness prompt may vary by version) |
| 4 | `playbooks/_shared/run-records.md:13` | DUP | "A correction to a written file is an Edit, never a rewrite of the whole file." | The Write tool's own description: "For partial changes, use Edit instead" | Delete the sentence | Probable |
| 5 | `docs/standards/playbook-authoring/outcome-contract.md:17` | MOOT | "It carries the whole trigger, so it is tested with near-miss asks (§6)." | `disable-model-invocation: true` keeps the description out of the model's context; every team playbook ships with it (`tools/plugin/build.mjs`, `tools/install-skill.mjs:54-55` for the `draft` maturity all 15 carry) | Reword §1: a playbook's description is one "Use when" line for the people who pick it (the `/` menu, the cockpit list); the trigger rules apply when a skill becomes model-invoked | Confirmed |
| 6 | `outcome-contract.md:91` | MOOT, already scoped | "A model-invoked skill has a set of asks that should start it…" | As #5 | None: it already says "model-invoked". Cite it from §1 | Confirmed |
| 7 | `tools/doc-audit/check.mjs:340-341, 344, 347` | MOOT | the "Not for", over-300-character and third-person description warnings | As #5 | Skip these warnings for a skill that ships with `disable-model-invocation`: in Core, a playbook whose maturity is below the invocable levels of `install-skill.mjs`. Keep the spec errors (1,024 characters, no tag) and the "Use when" warning, since people read that line. A test each way | Confirmed |
| 8 | `docs/architecture/context-loading.md:16`, `:73` | MOOT, partly | "L1 Discovery … Name + description of every OS-installed skill, playbook and agent … ≤ 2,500 tokens" | Disabled skills are not in the listing; agent descriptions are | L1 counts model-invocable skills and agents only, and says so | Confirmed |
| 9 | `context-loading.md:29` | MOOT | "L1 through the native listing; then the agent selects (§3) and loads one L2 body" | The model cannot select a disabled skill; the owner runs it by `/name` (R2-D9) | "…then the owner invokes a playbook by name, and the harness loads its L2 body" | Confirmed |
| 10 | `context-loading.md:84`, `:88` | MOOT | the eval rows LL-02 "`bug-resolution` activated" and LL-06 "The correct skill is named without activating it" | As #9 | Mark both as applying to model-invocable skills only, or move them to a future model-invoked skill's eval | Confirmed |
| 11 | `agents/eos-executor.md:23`, `agents/eos-investigator.md:24` | MOOT, partly | "never a playbook, which runs only on the main thread" | The Skill tool refuses a disabled skill | Keep: it is also the reason (a playbook runs on the main thread), and it holds if a playbook becomes model-invocable. No change | Confirmed; kept on purpose |

**What still reads a description** (checked by the reviewer): the owner's `/` menu, the cockpit's playbook list (`tools/cockpit/sources/core.mjs:74-83`, first sentence) and the agent descriptions, which stay in the model's context. `start-work` routes by its own table, not by descriptions. So the descriptions stay, as one line for people.

**Checked and rejected** (stricter than native, or a different mechanism; the full list is in `measure/native-review.md`): "never a foreground sleep" (`_shared/watch.md:5`: the PowerShell tool does not block a sleep); commit messages through a file; output to a file (the native file starts above about 30,000 characters); Monitor waits; worktrees from `pr_base` kept until the merge; run records on disk; the progressive-disclosure Know-how lines (the documented pattern); the 4,000 and 6,000-token caps.

## Decisions for the owner

| # | Decision | Recommendation | On yes / on no |
|---|---|---|---|
| D1 | **Playbook descriptions become one line for people** while the playbooks ship disabled (#5, #7 to #10). If one later becomes model-invoked, the trigger rules apply to it again. A C0 change to two standards (outcome-contract, context-loading) | Yes | Yes: S2. No: the checks and budgets stay as they are, and the 12 descriptions keep their trigger wording |
| D2 | **Delete the agents' Read sentence** (#2) rather than correcting it | Yes: the harness enforces and explains the rule itself, and the sentence is one of the few lines every executor and investigator loads | Yes: S1 deletes it. No: S1 rewrites it to the documented rule |
| D3 | **Eval only the lines a run acts on** (#1, #2): the phase evals of bug-resolution (3 cases) and feature-development (4 cases), k=3 on two arms (before, after). The standards and checker changes are held by unit tests | Yes | Yes: S3. No: S1 ships on the review alone, and the eval READMEs say the lines were removed without an eval |

## Slices

| # | Slice | Done when | Estimate |
|---|---|---|---|
| S1 | Run-affecting text (#1 to #4): recheck the docs page wording for #1 and #2, then edit `run-records.md:13,17`, both agent files and `working-defaults.md:45` | No touched file asks to re-read a `SKILL.md`, and no agent states the Read rule; `node tools/doc-audit/check.mjs playbooks agents docs/standards` reports 0 errors | 35 |
| S2 | Standards and checker (D1: #5, #7 to #10): reword outcome-contract §1, context-loading §1, §2 and the LL-02 and LL-06 rows; `check.mjs` skips the trigger-wording warnings for disabled playbooks, with a test red at the base for each direction | `node --test tools/doc-audit/` green; `check.mjs playbooks` reports no description wording warning for a draft playbook and still warns for an invocable one in the fixture | 55 |
| S3 | The eval (D3) for S1's run-affecting lines | No case loses more than its noise band; results in `evals/bug-resolution/RESULTS.md` and `evals/feature-development/RESULTS.md`. A loss reverts that line, never regenerates an expectation ([R-TEST-03]) | 90 |
| S4 | One independent review of the combined diff ([R-REV-01]); a patch line in `plugin/CHANGELOG.md` | No Critical or High open | 20 |

## Coordination

Plan 093 (another session, install-pack cleanup) edits `tools/install/`, `tools/plugin/build.mjs`, `tools/init/init.mjs`, `profiles/team.yaml` and single sentences of `_shared/brief-common.md`, `feature-development/SKILL.md`, `start-work/SKILL.md` and `product-html/SKILL.md`. This plan touches none of those files. Plan 093 also removes the `Write(...)` deny rows that `init` writes (they do not match: the docs say to use `Edit(...)`), so that native mismatch is not repeated here.

Plan 092 changes: its S0 keeps only the `rtk` defect (part a), and its D5 and the D5 half of S11 move here as D1 and S2.

## Out of scope

- The padding of plan 092 (restatements of our own files, rare-case detail): those repeat Core, not Claude Code.
- Anything stricter than the native mechanism, and anything in the rejected list above.
- A playbook becoming model-invocable (a maturity change, `eos-maturity` experimental or above): its own decision.

## Done when

1. No team-shipped text asks the model to redo what the harness does (#1), or states a harness rule differently from the docs (#2); #3 and #4 are gone (S1).
2. No standard, check or budget treats a disabled playbook's description as a model trigger, and each checker change has a test each way (S2).
3. The run-affecting removals hold their phase evals at k=3, or are reverted (S3).
4. One independent review leaves no Critical or High open (S4).

## Log

- 2026-12-15: drafted on the owner's request, from the native-behaviour check against the Claude Code docs, plan 092's two findings and one independent review layer (`measure/native-review.md`). Each finding was rechecked at its line on `a0b3c7a`, and #2 was reclassified from duplicate to override. Nothing is built.
- 2026-12-15: built on the owner's request ("execute the cleanup and commit"), D1 to D3 as recommended. Done when: 1 met (the docs recheck confirmed the compaction re-attach and the read-before-edit wording; `run-records.md:13,17`, both agents' line 17 and `working-defaults.md:45` changed). 2 met (outcome-contract §1, context-loading L1, §2, LL-02 and LL-06; `check.mjs` gates the "Not for", 300-character and third-person warnings on `INVOCABLE`, the new test fails on the base checker and passes after; 132 tests of `tools/doc-audit/`, `tools/plugin/`, `tools/install/` and `install-skill` pass; `check.mjs` over playbooks, agents and the two docs folders reports 0 errors). 3 **not met**: the eval was not run (7 cases, 3 trials, 2 arms, on a machine at its memory guard); it is due before the plugin's tag, with `evals/bug-resolution` and `evals/feature-development`. 4 met: one eos-reviewer pass, 0 Critical or High, 2 Medium (two more unconditional proxy lines in `_shared/workspace.md:40,42` and `ticket-tester/references/checks-and-proofs.md:8`) and 2 Low (run-contract wording, the `INVOCABLE` fallback for an older installer), all fixed. review: 1/5.

# Plan 020: bug-resolution run efficiency

Status: Phases 1 and 2 done (2026-11-07). Next: Phase 3, applied by the owner in a session of project a's repository; then Phase 4 on the next real bug.
Size: L (tools, playbook, harness config, one field run). Owner yes: 2026-11-07, "atue no plano para corrigir todas estas issues", recommended answers taken for decisions 1–5.

## Why

The first bug-resolution field run (project a, session `b8df828b`; its record is in project a's Vault) was correct and followed every gate, but cost 41.2M tokens: 4× the plan 003 target (10M) and 2× the baseline (19.2M). 98.9 % of it is context re-read: 162 API calls × 252k tokens on average. Measured on the transcript (confirmed):

| Cost driver | Share | Owner of the fix |
|---|---|---|
| Base context before any work: 83k tokens × 162 calls (tool names 48.7k chars, skill listing 39.2k, CLAUDE.md 32.7k, agent listing 16.3k, MCP instructions 15.2k) | 33 % | harness config (Phase 3) |
| Reproduction loop in the main context: 9 attempts, context 181k → 252k, re-read by the ~90 later calls | ~15 % (probable) | playbook (Phase 2) |
| Ledger-only calls: 17 calls re-reading 5.1M; evidence and sheet writes: 13 calls, 3.9M | ~22 % | tool + playbook (Phases 1–2) |
| Playbook entry: SKILL.md + run-contract.md, ~15.4k tokens read at the start, re-read every call | ~4 % | playbook (Phase 2) |

Execution defects of the same run: inline JSON broke shell quoting, so S7–S14 were appended after the fact; a SHA typed by hand named the wrong folder, so the first full suite never ran; `state.yaml` closed as `done` still pointed `resume_at: S16`; the turn ended while a background suite ran (2 extra owner turns, ~6 idle min); the go-ahead's risk line had 2 items until the owner asked (then R1–R9); the Jira comment needed a second, formatted version; the run log did not show that bug-resolution ran (loaded by `Read`, not `Skill`); the fix worktree keeps the ignored `e2e/` repro harness.

## Ledger: what is needed

Readers found in code: `gate`, `side_effect`, `evidence` (ledger validate, cockpit, kpi, audit), `answer` (kpi, cockpit analytics), `process` (cockpit), `review`, `learning` (kpi, knowledge), `step` (cockpit stage and charts, checks, prd build). `baseline` has no code reader; the agent reads it at step 20.

| Kind | Lines in the run | Keep? |
|---|---|---|
| gate, side_effect, answer, process, review, learning | 34 | yes: approval trail (R-OUT-01), resume idempotence, cleanup (R-OPS-01), KPIs |
| baseline | 4 (9.2k chars) | yes |
| step | 22 | yes: the cockpit's lanes and the step count come from them |
| evidence | 39 | yes: one per record, and gates must cite existing IDs |

Decision (revised in Phase 2): keep every line. Contract §4 makes the ledger's order the run's order ("never backfilled after later work"), one `step` line after every step and one `evidence` line per record; that is the audit guarantee every playbook shares, so thinning or batching lines at a milestone would break it. The file itself is small (32k chars); the cost was 17 calls that did nothing but append (5.1M tokens re-read), while 15 other appends rode on a work command at no extra call. So each step's lines now go in the same shell call as the command that finishes the step (`--batch` from a quoted heredoc), and the subagent's steps land in one batch right after its dispatch. Fewer records would need a contract change in `_shared/`, an owner decision.

## Harness: what can be scoped per repository (docs checked 2026-11-07)

| Item | Control | Removes from context? |
|---|---|---|
| user-scope MCP servers | `/mcp` toggle in that project (stored in `~/.claude.json` `disabledMcpServers`) | yes, not connected |
| claude.ai connectors | `"disableClaudeAiConnectors": true` in the repo's `.claude/settings.local.json`; one connector: `/mcp` toggle | yes |
| user skills | `skillOverrides: { "<name>": "off" }` in the repo's `.claude/settings.local.json` (already used globally) | yes |
| user agents (`~/.claude/agents`) | no per-project hide (deny only blocks use); move eval-only agents into the project that uses them | only by moving |
| CLAUDE.md, memory | trim the files; `/context` shows the breakdown | yes |

`settings.local.json` is not committed, so nothing becomes a dirty file in the product repo.

## Phases

### Phase 1: tools (done 2026-11-07, this session)
- `ledger.mjs append <run> --batch <@file|->`: one `<kind> <json>` per line, all validated, one write; a refused line writes nothing and is named.
- `ledger.mjs validate`: `status: done` with `handoff.resume_at` set is an error (partial and abandoned keep it).
- `log.mjs`: a `SKILL.md` read from outside the session folder counts as a skill `via: read`; new field `base_context` (first turn input).

Done when (met): ledger tests 97/97 and run-log tests 39/39 with the new tests written red first; importers (cockpit, pr-sync) 177 pass, 0 fail; the real transcript digests to `bug-resolution via read`, `base_context 83126`, tokens 41,203,864 unchanged; `validate` on that run names the stale `resume_at`.

### Phase 2: bug-resolution playbook (done 2026-11-07, same session at the owner's request)
Only `playbooks/bug-resolution/**`, the PRD's pointer to it and a new budget test; `_shared/` untouched (other sessions edit it).
1. Ledger lines ride on the command that finishes their step (decision above); the JSON goes through a quoted heredoc, never inline.
2. Steps 9–14 (reproduce and diagnose) run in one investigation subagent briefed from `assets/investigate-brief.md` (goal, acceptance items, at most 5 paths); it returns 15 lines and the records, writes no run state, asks nothing; the main thread records the steps and G1. Step 8 (pre-flight, G-PRE) stays in the main thread because it asks the owner.
3. Before the go-ahead: list the callers of every symbol the fix touches (`git grep`), each one a risk with its check.
4. A background task with no owner decision pending is waited on (Monitor), never a turn end.
5. Every SHA in a path or a record comes from `git rev-parse`, never typed.
6. Ticket comment template: Reproduced, Cause, Fix, Tests, To check after deploy.
7. Finish: `updated`, `elapsed_min` and `resume_at: ~` on done; the repro harness leaves every kept tree (`git status --porcelain --ignored` of the folders the run created prints nothing).
8. Entry: SKILL.md becomes an index (≤ 6k tokens with what it makes mandatory) plus one file per phase, read when entering it; a budget test fails above 6k at the start and 10k before the first gate.

Done when: budget test green; the playbook's own tests and `ledger validate` on a replayed run green; no file outside `playbooks/bug-resolution/**` and its test changed without the owner's yes; reinstall through `install-skill.mjs` shows no drift.

Result: SKILL.md is an index (phase table with a "Read on entry" column the budget test reads; the `## S0`…`## Finish` headings and step numbers the cockpit parses are kept). Start load 5,169 tokens (was ~15.4k; doc-audit's S0 count, without contract §1: 4,295): met. Load up to G2: 21,068 tokens: not met; `run-contract.md` and `sheets.md` alone are ~9k, so the 10k target waits for the W2.1 split in `_shared/` (the test is a `todo` with that reason). A sentence-by-sentence diff of the old SKILL.md against the new files shows only the planned changes. No replayed run exists to validate against; Phase 4 is that check. The post-commit hook installs the committed playbook.

### Phase 3: harness for project a's product repository (~20 min, in a session opened there per R-PROJ-01)
Measured on the field run's first turn: of the 48.7k chars of deferred MCP tool names, claude.ai connectors were 27.6k (one voice connector alone 18.7k), another project's server 3.3k and a second tracker server duplicating the one used 2.8k; the skill listing (37.7k) held ~110 directory-scoped duplicates of the repo's own skills, one set per worktree folder of the editor workspace. Run `/context`, then: `disableClaudeAiConnectors: true` in the repo's `.claude/settings.local.json` unless a connector is used there; MCP servers of other projects and the duplicate tracker off by `/mcp`; `skillOverrides: off` for user skills of other projects; remove finished worktrees from the editor workspace. Keep the tracker server the run used. The `docs-eval-*` agents stay user-level: the eval they serve runs in other repositories. Expected: ~12k tokens off the 83k base (probable), ~2M tokens per run.
Done when: `/context` before and after are recorded; base context ≤ 50k (probable target); the next run log's `base_context` confirms it.

### Phase 4: validation (~70 min, owner-paced)
The next real bug with `/bug-resolution`, measured with the Phase 1 fields against this run.
Done when: ≤ 25M tokens and ≤ 4 owner turns, the same gates passed with evidence. The 10M target of plan 003 needs fewer calls per step on top; decide after this run.

## Out of scope
The W2.1 split of `run-contract.md` for the other playbooks; feature-development, pr-review, pr-feedback; rules and safety nets (R-SAFE-01); the cockpit (another session's work in progress); the ticket-tester.

## Log
- 2026-11-07 Phase 1: ledger `--batch`, done-state check, run-log `via: read` and `base_context`. Tests red first, then green (see Done when). The field run's state still carries `resume_at: S16`; it is project a's record and stays as written.
- 2026-11-07 Phase 2 (owner: "implemente tudo"): SKILL.md split into an index and `references/phases/` (9 files), `references/autonomous.md`, `references/messages.md`; new `assets/investigate-brief.md` and `assets/ticket-comment.md`; callers-before-risks at step 15; SHAs from git; wait in-turn on background work; Finish clears kept trees and closes the state; `tools/playbooks/budget.test.mjs` (written after the split, so not red-first; on the old SKILL.md its first test fails, having no "Read on entry" column). Ledger decision revised: keep every line, cut the calls (contract §4 order guarantee). Tests: 409 pass, 1 todo (pre-gate budget), 1 fail that passes alone (`cockpit/message.test.mjs`, a timing assertion under parallel load, untouched here); `prd build --check` clean.

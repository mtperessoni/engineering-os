# Plan 020: bug-resolution run efficiency

Status: Phase 1 done (2026-11-07). Next: Phase 2 in a fresh session (R-CTX-01).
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
| baseline | 4 (9.2k chars) | yes, but the failing list lives in the evidence file the line cites |
| step | 22 | milestones only (~8: intake, reproduced, diagnosed, go-ahead, fixed, verified, shipped, finished) |
| evidence | 39 | only claims a gate or a sheet cites (~12); the evidence files stay the proof |

The file itself is small (32k chars). The cost is one call per append, so every milestone writes its lines in one `--batch` call, chained to the command that produced the evidence when it can be.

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

### Phase 2: bug-resolution playbook (next session, ~120 min)
Only `playbooks/bug-resolution/**` unless the owner of the `_shared/` work-in-progress agrees (plan 019 and the W2.1 contract split have uncommitted edits there).
1. Ledger diet as in the table above, one `--batch` call per milestone; the JSON goes through a quoted heredoc, never inline.
2. Steps 8–13 (explore and reproduce) run in one subagent with a brief (goal, G1 criteria, at most 5 paths); it returns `evidence/repro/attempts.md`, the G1 evidence and 15 lines, and writes no run state.
3. Before the go-ahead: list the callers of every symbol the fix touches (`git grep`), each one a risk with its check.
4. A background task with no owner decision pending is waited on (Monitor), never a turn end.
5. Every SHA in a path or a record comes from `git rev-parse`, never typed.
6. Ticket comment template: Reproduced, Cause, Fix, Tests, To check after deploy.
7. Finish: `updated`, `elapsed_min` and `resume_at: ~` on done; the repro harness leaves every kept tree (`git status --porcelain --ignored` of the folders the run created prints nothing).
8. Entry: SKILL.md becomes an index (≤ 6k tokens with what it makes mandatory) plus one file per phase, read when entering it; a budget test fails above 6k at the start and 10k before the first gate.

Done when: budget test green; the playbook's own tests and `ledger validate` on a replayed run green; no file outside `playbooks/bug-resolution/**` and its test changed without the owner's yes; reinstall through `install-skill.mjs` shows no drift.

### Phase 3: harness for project a's product repository (~20 min, in a session opened there per R-PROJ-01)
Run `/context`, then: claude.ai connectors off unless one is used there; MCP servers of other projects off by `/mcp`; `skillOverrides: off` for skills of other projects or unused there (ai-kit, docs-flow-eval…); move `docs-eval-executor` and `docs-eval-reader` into `engineering-os/.claude/agents`. Keep the tracker server the run used. The concrete list is written to project a's Vault, not here.
Done when: `/context` before and after are recorded; base context ≤ 50k (probable target); the next run log's `base_context` confirms it.

### Phase 4: validation (~70 min, owner-paced)
The next real bug with `/bug-resolution`, measured with the Phase 1 fields against this run.
Done when: ≤ 25M tokens and ≤ 4 owner turns, the same gates passed with evidence. The 10M target of plan 003 needs fewer calls per step on top; decide after this run.

## Out of scope
The W2.1 split of `run-contract.md` for the other playbooks; feature-development, pr-review, pr-feedback; rules and safety nets (R-SAFE-01); the cockpit (another session's work in progress); the ticket-tester.

## Log
- 2026-11-07 Phase 1: ledger `--batch`, done-state check, run-log `via: read` and `base_context`. Tests red first, then green (see Done when). The field run's state still carries `resume_at: S16`; it is project a's record and stays as written.

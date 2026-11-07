# Engineering OS: audit against the Agent Skills overview, degrees of freedom and progressive disclosure (2026-11-07)

Read-only audit. No other repository file was changed. Labels: **C** means confirmed, read on disk or measured by a command in this audit. **P** means probable, an inference. Findings already recorded in [project.md](project.md) or the two playbook records are cited by their ID, not repeated.

Sources:
- [Agent Skills overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview), read in full by a docs subagent;
- [best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices), the section "Set appropriate degrees of freedom".

Commands run (read-only):
- `node tools/doc-audit/check.mjs --no-terms playbooks rules`: 52 files, 0 errors, 20 warnings (`s0-load` 5, `skill-size` 4, `description` 5, `dup-sentence` 6).
- Byte counts ÷ 4 of every playbook file.
- grep over the user-level harness settings and the installed skills.

## 0. Summary

12 findings: **1 High, 6 Medium, 5 Low**.

Most of what this audit found is already in plan 005:
- the run-contract split is slice 4, run now by session engineering-os-8f;
- prose turned into scripts is slice 6;
- description and size budgets are D8;
- the hooks are D4.

This record adds what is new and names the slice that should absorb each finding.

## 1. Against the overview

| ID | Overview says | Here | Sev. | Absorbed by |
|---|---|---|---|---|
| N1 | `name`: at most 64 characters, lower-case letters, digits and hyphens only, no XML tags, no reserved words `anthropic` or `claude` | `check.mjs` checks name equals folder only; no length, charset or reserved-word check (C, grep of `check.mjs`). Today's five names pass (C). project.md LC-01 lists "reserved prefixes" as missing, no slice owns it | Low | new slice 10 |
| N2 | Level 2, the SKILL.md body: "Under 5k tokens" | Bodies: bug-resolution 6,817, pr-review 6,841, feature-development 5,933, pr-feedback 5,491 (C, `skill-size`). They are over Anthropic's figure, not only over our 4,000 cap | Medium | slice 4, plus the body move in §3 PD2 |
| N3 | Level 1, the metadata: about 100 tokens per skill | Playbook descriptions are 813 to 981 characters, about 200 to 245 tokens (C, `description`) | Medium | D8 (trigger phrasings cut when 004 closes) |
| N4 | Scripts are executed code; "Treat like installing software"; "Even trustworthy Skills can be compromised if their external dependencies change over time" | Installed playbooks call `node "$EOS_CORE/tools/…"`: 11 calls in the installed `shared/run-contract.md` alone (C). `$EOS_CORE` is the shared working tree, where ten sessions were running on 2026-11-07 (C, ListAgents), so one session's uncommitted script edit runs inside another session's playbook run (P) | **High** | ADR-0013 options (aggravates F07) |
| N5 | Custom skills do not sync across surfaces; runtime differs by surface (API: no network, no installs) | The playbooks run only in Claude Code: they need bash, git, Node, `$EOS_CORE` and the Vault (C, run contract §1). No document states that they are Claude Code only (P, not searched beyond the taxonomy and ADR-0013) | Low | ADR-0013 note |

## 2. Degrees of freedom

Principle: low freedom only where the path is narrow, meaning a deterministic, fragile or irreversible operation. Everywhere else the agent gets the goal, the done condition and the reason.

| ID | Finding | Sev. | Absorbed by |
|---|---|---|---|
| DF1 | Deterministic bookkeeping is written as prose for the agent to carry out by hand, the worst of both: low freedom and error-prone. Examples: run folder name and `rN` (run contract §4), `stop_at_min` (§6), worktree path, make and remove (§2a), the outward count (§5), evidence and deviation ID formats (§4). Redaction (§4a) is already slice 6 | Medium | slice 6, extended |
| DF2 | The label rule makes every fact line of every sheet and message carry `(confirmed\|probable, E-id)`, including time, cleanup and "none" lines (run contract §7, one paragraph of about 1,500 tokens). It is judgment work held at the lowest freedom, and the largest form cost of a run (P). Narrowing it to verdict and decision lines (cause, reproduced, AC met, nothing posted) changes `checks.mjs labels` and the `*-labels-on-facts-and-claims` graders | Medium | new slice 9 |
| DF3 | Micro-scripts of git and file handling sit inside judgment steps (bug-resolution step 16's `status --porcelain --ignored`; copy to `evidence/repro/` before delete). An invariant there belongs to a script or to `validate`; anything else needs only its goal ("the baseline measures the base, not the reproduction") | Low | slice 6 or slice 1 |
| DF4 | Correctly placed at low freedom: human gates, outward actions, `ledger.mjs`, `checks.mjs files\|budget\|render`, `which-lite.mjs`, `audit.mjs`, the pre-commit. The safety hook `guard.mjs` is written but not wired (C, no `guard`, `session-context` or `route-hint` in the user settings), so destructive git is held by prose only | — | D4 |

## 3. Progressive disclosure

| ID | Finding | Sev. | Absorbed by |
|---|---|---|---|
| PD1 | The S0 load is 14,440 to 18,903 tokens against the 6,000 cap (C, `s0-load`). The main cause: step 0 reads `run-contract.md` whole (9,526 tokens), when S0 needs only §1, §4 (create or resume) and §6 (scope line) | Medium | slice 4 (8f) |
| PD2 | SKILL.md bodies load phases a run may never reach: P7 Ship, Finish, Exits, Owner messages. That is level 3 content held at level 2 | Medium | slice 4 or slice 1 |
| PD3 | Two nested reads, one level deeper than the guide allows: `_shared/host-github.md:25` reads `merged-subject.md`; `_shared/review-brief.md:13` reads `exceptions.md`. The run contract itself reads further shared files (its §9) | Low | slice 1 |
| PD4 | `docs/architecture/context-loading.md` §4 prescribes `Load:` lines and check LC-14. No playbook has a `Load:` line; all use "read X when" (C, grep). One of the two must change ([R-SSOT-01]); the practice is the one that works (P) | Low | slice 8 owner, or slice 4 |
| PD5 | L0 is near its limit: `rules/bootstrap.md`, `core.md` and `delivery.md` total about 1,420 tokens against the 1,200 budget, with the lint error at 1,500 (C, bytes ÷ 4) | Low | report only |

Done well, no change needed:
- the run contract §9 "Read when" table;
- examples read only "when you write the first one";
- the split between `assets/` and `references/`;
- every level 3 file under 100 lines;
- scripts run, never read;
- knowledge found through `INDEX.md` search;
- budgets counted in tokens rather than lines.

## 4. Proposed plan amendment

These items are for the owner's sheet when the plan 005 `plan.md` is free of the other session's uncommitted edits:
- **Slice 6** gains DF1 and DF3. Estimate 150 → 200.
- **New slice 9**: labels on verdict and decision lines only (DF2), with the graders and `checks.mjs labels`. About 90. Runs after 004 closes, because it touches `playbooks/**` and `evals/fixtures/**` (D2).
- **New slice 10**: name length, charset and reserved words in `check.mjs` (N1), failing test first. About 30. Needs the owner of the uncommitted `check.mjs` edits to agree.
- **ADR-0013** gains N4 and N5 as inputs to its options.
- **Slice 4** inputs N2, PD1 to PD4 were sent to session engineering-os-8f on 2026-11-07 as data, not as approval.

[R-SSOT-01]: ../../../rules/core.md

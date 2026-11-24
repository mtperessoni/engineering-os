# Plan 065 slice 0: baseline and mechanisms

## Baseline (2026-11-24, confirmed)

Four field runs of one client project; per-run numbers and ticket keys stay in that project's Vault (`metrics/model-tiers-065/audit-2026-11-24.md`, with `collect-2026-11-24.json` and the `agents.mjs` script). Summary:

| Measure | bug-resolution (3 runs) | feature-development (1 run) |
|---|---|---|
| Median cost | $35.94 | $43.19 |
| Median wall | 203 min | 257 min |
| Main thread share of the day | $62.90 of $145.53 (43 %) | |
| R-AGT-03 (`collect.mjs`, slice A) | fail 3 of 3 | fail 1 of 1 |
| Dispatches overriding to Opus | 25 of 25 | 11 of 11 |

`collect.mjs` now reports these per run (`tiers.dispatches`, `tiers.main_models`, `tiers.agents`, contract `R-AGT-03`), so the pilot's numbers come from the same tool.

## Q4: where the main thread's model is set (confirmed)

- A skill's `model:` frontmatter applies "for the rest of the current turn"; "the session model resumes when you send your next prompt" (Claude Code docs, skills). A playbook waits on owner answers, so the frontmatter cannot hold the main thread, and each switch back would rewrite a 170k to 367k prompt cache. Not used.
- The session model comes from the launch: `/model`, then `--model`, then `ANTHROPIC_MODEL`, then settings `model` (docs, model config). The user settings hold `sonnet`, yet the four sessions ran Opus: Orca's launch chose it (its `worktree create --model` and the composer's model picker; probable, the picker's stored value was not read).
- Mechanism chosen: each playbook declares `eos-main-tier` in its metadata; the run contract (and feature-development's Read step) says the first scope line names a mismatch once, with the switch, while the context is small. `collect.mjs` reports `main_models` per run, so a run on the wrong model shows in the audit. The owner launches playbook sessions on Sonnet from Orca for the balanced-tier playbooks.

## W: Orca and worktrees (confirmed, 2026-11-24)

- Orca keys a worktree by `repoId::path` and reads its branch live (`orca worktree list --json`), so moving the branch inside a tree keeps its name and links.
- `orca worktree rm --force` on a scratch tree of this repository with a `node_modules` junction into a scratch folder removed the tree and left the junction's target and its sentinel file intact; the probe branch and tree were removed after. The UI's delete runs in the same runtime (probable).
- Orca cut the project's ticket trees from `origin/main` (its `origin/HEAD`), 111 commits behind `origin/dev` with 7 commits `dev` lacks. `session-tree.mjs` counts only commits on no remote branch as the tree's own, so those trees are reused and moved to the base. Setting the repository's Orca base ref to the PR base (`orca repo set-base-ref`) is the owner's call.

## T2.3: main-thread steps that judge

`orchestration-audit.md` beside this file lists 32, with file:line and the proposed owner; slice 1 moves bug-resolution's and feature-development's out of the main thread (diagnosis, options with callers, map, plan draft, fidelity verdicts, review triage) and records the rest under `eos-main-tier: deep` for the playbooks whose main thread still judges (pr-review, pr-feedback, doc-audit, run-audit, product, product-ticket, alert-resolution) until a later delivery. ticket-tester, start-work, housekeeping, cron and product-html have no judging step on the main thread (rows 13 and 32), so they take `balanced` now, by the owner's instruction of 2026-11-24 (Sonnet for routine work), beyond Q1's first two.

## New deep dispatches, priced (probable)

From the 2026-11-24 investigators: a diagnosis dispatch after G1 costs about $1.30 to $2.60 (the two diagnosis continuations of that day); a plan-drafting dispatch in feature-development about the map's $2.56. Against the expected savings (main thread about $31, executor phases about $24, reproduction about $10 on that day), the net stays above the 35 % target.

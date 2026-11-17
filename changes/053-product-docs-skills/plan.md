# 053 — Product documents and the `product` playbook

Size L (R-DEL-05: a playbook, a shared standard and a rule change). Owner's yes: the decision sheet of 2026-11-16 and its follow-ups ("siga em frente"; "uma skill de entrada com progressive disclosure"; "são playbooks... artefatos no repositório do projeto, não no Vault... implemente de ponta a ponta"). The Starter Kit was ruled out by the owner and nothing of it is used.

## Goal

The owner narrates a product; one command, `/product`, finds where it is, organizes the narration into the right PRDs, then design, then a parallel multi-model build, in any session, from the documents alone, and without every change turning into a document change.

## Where things are

| What | Where |
|---|---|
| The playbook | `playbooks/product/` (`SKILL.md`, `references/phases/{s0-start,p1-define,p2-design,p3-build}.md`, `references/{product-docs,prd,trd-and-adr,orchestration}.md`, `assets/` templates) |
| The product documents it writes | the target repository's `docs/product/` (vision, PRDs, TRDs, ADRs, plans), never the Vault |
| The Vault | only the project's `project.yaml` (S0 registers a new repository on the owner's yes) and the run note at Finish; no run folder |
| Evaluation cases and fixtures | `evals/product/` (10 cases; not installed) |
| The route | `playbooks/start-work/SKILL.md`, row `product` |
| Installed | `~/.claude/skills/product` (draft: command only, `/product`) |

## What was decided

| Decision | Why |
|---|---|
| A playbook of the light form: no run folder, state read from the documents, only the run note (precedent: housekeeping, cron) | The owner wants sessions to resume from the repository's artifacts, and EFF-19 prefers the smallest record |
| The standards live in `playbooks/product/references/` | `playbooks/_shared/` is copied into every installed playbook; these are 24.5 KB only `product` needs. The standards index, `playbook-prd.md §7` and R-AGT-01 point there |
| S0 handles a repository with no Vault project: ask the owner, show the `project.yaml`, write it and run `terms-derive` on the yes | The resolver stops on `inbox/unregistered` and no register tool exists |
| The unit of change is the requirement row; most changes touch no document | Keeps documents a guide, not a gate (product-docs §4) |
| Organizing the narration is the playbook's job: notes while listening (`intake.md`, untracked and transient), clusters, a first release of at most about 4 PRDs, later contexts `planned` with no files | The owner narrates "millions of things"; PRDs for work nobody starts are the pollution to avoid |
| `approved` is only the owner's word on a document's content | An evaluation run self-approved its TRDs and built in one pass |
| Worktrees are kept and listed, never removed by the run | `workspace.md` 2a and `dod.md` |
| R-AGT-01 gains one clause: a wave of an approved orchestration plan, at most 3 executors, own worktrees, the plan sheet being the yes | The owner allowed relaxing it; the clause only adds |
| Orchestrator on the balanced tier; deep tier only in subagents | EFF-34 |
| Commits only when the owner asks | R-OUT-01, R-GIT-01 |

## Evaluation (skill-creator method; assertions written before the runs; runs and graders are separate subagents)

Cycle 1, three skills: 94.3/60.0, 100/74.7, 84.3/55.7 percent (with/without). Cycle 2, one entry skill (the content later became the playbook unchanged): 10 cases, 98.3 % with against 49.1 % without.

| Case | With | Without |
|---|---|---|
| narration-three-contexts | 5/6 | 0/6 |
| ambiguous-sync-requirements | 5/5 | 4/5 |
| small-addition-existing-product | 4/4 | 4/4 |
| two-approved-prds | 7/7 | 4/7 |
| tiny-prd-no-trd | 3/3 | 2/3 |
| plan-from-approved-trds | 7/7 | 2/7 |
| small-change-no-plan | 3/3 | 2/3 |
| next-step-e-agora | 4/4 | 1/4 |
| build-before-design | 4/4 | 1/4 |
| big-narration-organization | 6/6 | 1/6 |

Not re-run through the entry point: `prd-fails-gate` and `build-skeleton-in-waves`. The migration to a playbook changed packaging (phase files, S0 registration, worktree rule, route), not the stage text: it was checked by the repository's own tests (221 run in `tools/playbooks` and the installer, 217 pass, 0 fail) and by `doc-audit` (0 errors), and an S0 smoke run on a new repository.

Defects the evaluation found and fixed: a PRD packed to its cap and a miscount; size S skipping test first; a plan unable to name its foundation dependency (`after`); a first release of 6 PRDs and 78 `REQ`; a run that approved its own TRDs and built; an open question owned by a document.

## Caveats (confirmed unless marked)

- The baseline agents inherit the global instructions, so "without" already knew R-AGT-01 and the review rule, and one baseline mentioned the old kit. The measured gap is smaller than with a blank model.
- Several assertions name the playbook's own formats (`REQ-NNN.n`, `docs/product/prds`) and favor it. The substantive gaps: metrics per goal, no solution in the PRD, no TRD for a trivial PRD, a fresh-context review, the order of stages, not documenting what nobody will start (the baseline wrote 24 files and about 22,000 words for the marketplace).
- Order-sensitive assertions are self-reported. One run per case and arm, no variance estimate. Cost columns exclude nested subagents.
- `prd-fails-gate`, `small-addition-existing-product` and `small-change-no-plan` barely separate the playbook from the baseline: regression cases.
- The playbook is `draft`: promotion to `experimental` needs 3 trials per case and a trigger set of 12 queries (6 near-miss). The eval cases are in skill-creator format, not the repository's `evals.json` runner format.
- No PRD of the playbook under `docs/prd/` (no test requires one; §7 asks for the proposed rule rows, which the phase files hold).
- `playbooks/_shared/debug.log` is a stray file the installer copies into every playbook; not touched here.
- Results of the evaluation runs are in the scratchpad workspace, not kept here; `playbook-migration-map.md` beside this plan has the migration findings.

## Left

- A pilot on the owner's real project: `/product` in its repository (S0 registers it on the first yes). Replan after the first slice.
- A coverage check as a script, only if the pilot shows the manual check missing gaps (owner prefers lean tooling).
- Nothing is committed. The post-commit hook installs playbooks only on `main`; the playbook is already installed by hand.

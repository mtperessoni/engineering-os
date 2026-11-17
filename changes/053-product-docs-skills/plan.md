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

## Generated documents are folders

Decision: every PRD and TRD the playbook writes is a folder whose `README.md` is the entry (status, questions, log, ownership map live only there). Above 10 `REQ` a PRD adds 2 to 4 step files (`NN-<step>.md`, 3 to 10 `REQ`, about 80 lines each), one per journey step; a TRD above about 150 lines adds area files (about 120 lines each, 300 in all) by module group, named in the ownership map's `Detail` column. ADRs and plans stay single files.

Why: a link to the folder's README never changes when a document grows, so the first split moves no INDEX entry, plan `context:` or brief; an executor reads its step file plus the README instead of the whole PRD, and a TRD reader skips modules it does not own. Design and approval read the whole folder, so small documents stay a README alone (reviewed in `scratchpad/opus-structure-review.md`, verdict go with changes; probable gain, about 1,000 tokens per PRD read and more per TRD read, not measured on a real run).

Numbers (they win over anything older here): README-only PRD up to 10 `REQ`; step file 3 to 10 `REQ`, about 80 lines; PRD cap 20 `REQ` with the README up to about 100 lines and no total-line cap; 2 to 4 step files, more than 4 steps means two PRDs; TRD README alone up to about 150 lines, then area files up to about 120, 300 in all; TRD-000 is a folder like the others. No `REQ` range index is kept anywhere: a row is found by searching `| REQ-003.12 |` in the folder, and a row keeps its file after approval.

Status rule found by the evaluation: an addition the owner asked for keeps the PRD's status (the request is the owner's word on that row; anything beyond it is an `assumed` row or an open question). The status lives in the document's README and `INDEX.md` mirrors it; `vision.md` carries none.

Evaluation of the folder layout (2026-11-17; the playbook installed in `~/.claude/skills`, six cases run with the skill, graded by separate subagents against each case's own `graders/`): big-narration-organization 8/8 (4 PRDs: two README-only, two split into a README and 2 step files, nothing over its cap), two-approved-prds 8/8 (three TRD folders, a reviewer in a fresh context fixed 11 findings), plan-from-approved-trds 8/8, addition-to-split-prd 5/5 (the new row landed in the step file of its trigger, no file renamed), small-addition-existing-product 4/4, narration-three-contexts 6/7 (the failing assertion was test wording about the untracked `intake.md`, fixed). Not exercised by any run: a TRD that crosses about 150 lines and so needs area files (only the `split-prd` fixture shows one), and no run read the documents as a later agent would. The evaluation also showed `vision.md` duplicating each PRD's status and two runs treating the status of an edited PRD differently; both are fixed above.

Older documents: a single-file PRD or TRD written before this is read as it is, and becomes a folder only when it first needs a second file, with its INDEX path and inbound links updated in the same edit. Nothing is batch-migrated.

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

## On-request HTML view of the PRDs (`/product-html`)

Owner's request (2026-11-17): a readable, friendly web view of the PRDs, generated or refreshed only on request, never on a PRD or TRD update. Designed by a deep-tier model (`scratchpad/opus-html-design.md`), implemented by a balanced-tier model, then verified.

- **Where:** `playbooks/product-html/` (a light skill, `eos-kind: skill`, draft, command only, no gate, no run folder, ignores `--hyper`) and `tools/product-html/` (a zero-dependency Node renderer: `parse.mjs`, `render.mjs`, `cli.mjs`, `page.css`, `page.js`, tests with fixtures). `/product` is byte-identical and a test keeps it from ever mentioning HTML.
- **Why a script, not the model writing HTML:** about 3 to 4k tokens per run against an estimated 15 to 25k (probable), byte-identical output for the same input, every rule copied verbatim and checked by test.
- **Output:** one self-contained HTML per PRD and a hub, in `.product-view/` of the target repository, a folder that ignores itself (`*`), so no tracked file changes and nothing is committed. Each page says when, from which commit and from which digest of the sources it was made; `--status` and `--refresh` rewrite only the stale pages and the hub.
- **Look:** typeset like a specification, not a dashboard: the journey as numbered stations, each rule split into WHEN or IF and SHALL, acceptance checks expandable, open questions linked both ways to the rules they block, phase and status as marks, filters by phase and step, search, deep links, light and dark themes, print and mobile.
- **Verified:** renderer tests 58/58 (split-rebuild, split PRD, question links, malformed table, byte-identical rerun, inline code in the Who rows); playbook and installer tests 225 run, 221 pass, 0 fail; screenshots at 1440 and 390 px in both themes read by eye. Skill cases (`evals/product-html`, graded by separate agents): one PRD 5/6 (the failing assertion was over-specified and reworded), all PRDs 3/3, refresh 3/3, against 2/6 for a model asked to make the HTML with no skill (it wrote the file inside `docs/product`, with no hub, no flow links and no generation date).
- **Defects found by looking:** inline code in the Who rows showed literal backticks, and the provenance line sat tight against the first heading; both fixed. Still open: an empty filter result is only shown in the sidebar count.
- **Not exercised:** the print stylesheet and the keyboard help in a browser, and a TRD page (none in this version). "All PRDs on one page" is answered with the hub plus a page per PRD, which the skill says.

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

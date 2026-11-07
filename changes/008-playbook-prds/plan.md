# 008 Playbook PRDs: what each playbook does, how, and why

Size L (about 75 new files across five playbooks, plus a site generator), cut into three slices. Approved 2026-11-07 in the session that wrote this plan: the owner answered the decision sheet "1A 2A 3A 4A 5A 6A" ("Perfeito. Crie um plano e implemente") and added one requirement: a visual, standard HTML layout for every PRD that helps reading the rules.

## 1. Problem

The playbooks are written for the agent: numbered steps, evidence IDs, ledger kinds, gate predicates. They are hard to read for a person who wants to know what a playbook does, why each rule exists, and what to change. There is no product view of a playbook, so a change starts from the SKILL text and its intent is reconstructed each time. The design pages under `docs/designs/` describe a candidate v1, not the behaviour that ships today.

## 2. Design

| Part | What |
|---|---|
| Standard | `docs/standards/playbook-prd.md`: the twelve elements a playbook PRD covers, the file layout, the rule-ID format, the table conventions the generator reads, and the change flow |
| PRDs | `docs/prd/`: one folder per playbook plus `_shared/` for what every playbook shares. Progressive disclosure: `INDEX.md` routes, each playbook's `README.md` is a one-page overview, and every other file covers one topic and opens with "Load this when…" |
| Site | `tools/prd/build.mjs`, no dependencies: renders `docs/prd/` to a static HTML site in `local/prd-site/` (git-ignored): one layout for every PRD, phase-and-gate flow strip, rule cards (rule, why, where implemented), gate cards with type badges, owner-rule tooltips, a filterable all-rules page. `--check` validates without writing: unique rule IDs, complete rule rows, PRD rule references that exist, relative links that resolve |

- **Never loaded with a skill.** `tools/install-skill.mjs` copies only `SKILL.md`, `assets/`, `references/` and `playbooks/_shared/`; no playbook file links to a PRD.
- **Single source (R-SSOT-01).** The PRD owns *what and why*; the SKILL owns *how*, for the agent. Each PRD rule names the step that implements it and never copies its wording. A behaviour change edits the PRD rule first, then the SKILL, in the same commit. The generated site is never edited and never committed.
- **Rule IDs**: `<PB>-<area>-<nn>`, with `RUN` for shared rules and `BUG`, `FEAT`, `REV`, `FB`, `DOC` for the playbooks (no collision with the glossary's prefixes, checked 2026-11-07).
- **Baseline**: the working tree of 2026-11-07, playbooks at `eos-version` 0.4.3, including the uncommitted edits of concurrent sessions; each slice rechecks its playbooks against HEAD at its end.
- English for every file (R-LANG-01).

## 3. Slices

| Slice | Content | Files | Estimate |
|---|---|---|---|
| 1 | Standard, generator with tests, `INDEX.md`, `_shared/`, **bug-resolution as the pilot**; stop for the owner's review of the format | ~30 | 180 min |
| 2 | feature-development and pr-feedback | ~28 | 110 min |
| 3 | pr-review and doc-audit; doc-audit over `docs/prd/`; final review | ~26 | 110 min |

Out of scope: any change to a SKILL, reference, asset or `_shared/` file; changes to `docs/designs/` (overlaps are listed in each PRD's open questions); a PRD-to-SKILL drift checker; any push or publication.

## 4. Log

- 2026-11-07: plan written; slice 1 started.
- 2026-11-07, slice 1 done: standard, generator (`tools/prd/`, 11 tests green), `docs/prd/INDEX.md`, six `_shared/` topics and the bug-resolution pilot (15 files); 23 pages, 198 rules, `--check` 0 errors; doc-audit over the new files 0 findings after one duplicate sentence was replaced by a rule reference. Site checked in a browser at 1440 px: flow strip changed from a scrolling row to a wrapping grid, sidebar labels use the title before its colon, the rules table got fixed column widths. Baseline recheck: the playbook edits read from the working tree were committed by another session in d882579; `bug-resolution/SKILL.md` still carries 11 uncommitted lines (a Never / Done means / Owner supplies summary) that add no behaviour the PRD lacks. Next: the owner reviews the pilot's format, then slice 2.
- 2026-11-07, slice 1 revision (owner: "Melhore o layout do HTML … mais visual … desenhos e fluxos"): the site now draws flowcharts from short `flow` blocks (one journey per README, one "How it runs" per phase, three in `_shared/`), and derives the rest from existing tables and lists: In → phase → Out bands, gates as decision cards with choice chips, cases as if → then cards, routing and file cards, a touchpoint timeline, exit cards, icons per playbook and phase, "Phase k of n", per-playbook counts and a light or dark switch. The generator accepts any rule-ID prefix that defines rules (another session's `ticket-tester` PRD uses `TT`). 17 tests green; `--check` 0 errors over 36 pages and 251 rules (that PRD included); doc-audit over this plan's files 0 findings. Standard §3 documents the drawn tables and the flow syntax.
- 2026-11-07, slice 2 done (owner: "Segue em frente"): feature-development (15 files, 8 phase pages) and pr-feedback (15 files, 8 phase pages), each with a journey flow and a "How it runs" flow per phase. `--check` 0 errors over 64 pages and 418 rules (another session's ticket-tester PRD included); doc-audit over every plan-008 PRD file 0 findings after the shared run-folder files, the draft-on-command note and the playbook version moved to one place each (R-SSOT-01). Baseline recheck: both playbooks at HEAD 9a4f8a1, which changed only a run path in `pr-feedback/references/verify.md`. Push of the plan's commits still unanswered; they stay local. Next: slice 3, pr-review and doc-audit, then the final review.

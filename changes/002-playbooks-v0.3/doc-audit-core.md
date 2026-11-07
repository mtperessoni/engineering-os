# Doc audit of Core: first run of the checker

Date: 2026-11-06. Slice S6 of [plan 002](plan.md). Mechanical pass only (P1 of `/doc-audit`); the judgment pass (P2) and the owner's findings sheet (P3) were not run, because the owner is away and the other slices of this plan were still editing the same files.

Command, from the Core root:

```
node tools/doc-audit/check.mjs --root . --out <scratch>/doc-audit-core.jsonl
```

Scope: the checker's default, `rules/`, `docs/` without `docs/archive/`, `playbooks/` and `README.md`. The term check ran through `tools/hooks/term-check.mjs` over tracked files (exit 0, no registered term); files not yet tracked, such as this slice's new ones, were checked with the Core term command of the plan's constraints instead.

**Snapshot caveat.** S1, S3, S4 and S5 were editing rules, docs, shared files and playbooks while this ran. Earlier runs during the same hour showed 41 dead links to a `rules-seed.md` file and 5 stale "enforced now" claims, all gone by this run. Rerun the command after S9 before acting on any line below.

## Summary

| Files | Findings | Error | Warn | Info | Allowlisted |
|---|---|---|---|---|---|
| 112 | 38 | 7 | 26 | 5 | 0 |

| Check | Error | Warn | Info |
|---|---|---|---|
| `doc-size` | 0 | 1 | 0 |
| `dup-sentence` | 0 | 21 | 0 |
| `frontmatter` | 0 | 1 | 0 |
| `index-orphan` | 0 | 1 | 0 |
| `machine-path` | 1 | 0 | 0 |
| `path` | 6 | 0 | 0 |
| `read-when` | 0 | 2 | 0 |
| `s0-load` | 0 | 0 | 5 |
| **Total** | **7** | **26** | **5** |

## Top findings, triaged

Labels are from a reading of each flagged line (probable until the owner's sheet confirms them). Each names the slice that owns the file in plan §4.

| # | Priority | Finding | Triage | Proposed smallest fix | Owner slice |
|---|---|---|---|---|---|
| 1 | High | `machine-path` error at `playbooks/pr-feedback/references/example-feedback-sheet.md:12`: an absolute drive path in a Core playbook | true; also fails S1's new no-absolute-path test in `tools/install-skill.test.mjs` | write the path as `<Vault>/...` or a placeholder | S4 pr-feedback |
| 2 | Medium | `path` errors: `evals/failure-modes.md` (3 places), `evals/coverage.md`, `evals/fixtures/` in the playbook and evaluation standards | true: planned eval files written without a "planned" marker | add "planned (slice n)" on each line, or point to the existing suite files | S5 |
| 3 | Low | `path` error: "evals/evals.json" at `docs/standards/evaluation/formats-and-runner.md:7` | false positive: the name of the agentskills format, not a Core path | allowlist row `path<TAB>docs/standards/evaluation/formats-and-runner.md<TAB>evals/evals.json` on the owner's D | owner |
| 4 | Medium | `dup-sentence`: five sentences of `playbooks/feature-development/references/ac-verify.md` repeat `playbooks/_shared/ac-verify.md` | true: plan §3 moved AC-V to `_shared/`; the old reference is still there | delete the old reference and point step 15 at `shared/ac-verify.md` | S4 feature-development |
| 5 | Medium | `dup-sentence`: Finish and S0 boilerplate repeated across the four SKILL.md files (which-lite line, Vault sync, close the run, re-read of host writes) | true: plan §5 "pointers to the §3 references replace inline duplicates" | replace each copy with a pointer to `shared/dod.md` or contract §1 | S4 (all four) |
| 6 | Low | `dup-sentence`: four sentences shared by `playbooks/_shared/host-bitbucket.md` and `host-github.md` | intended in part: two variants of one procedure share their frame; the outward sentence belongs in `shared/outward.md` | keep the frame line; replace the outward and redaction sentences with pointers | S3 |
| 7 | Medium | `index-orphan`: `docs/designs/playbook-references.md` is linked from no file in scope | true: the S3 map has no index row yet | add a row to `docs/designs/INDEX.md` | S3 or S5 |
| 8 | Low | `read-when`: pointers to `references/review-brief.md` (bug-resolution) and `references/ac-verify.md` (feature-development) outside a step | true, and both files are superseded by `_shared/` | goes away with #4 and #5 | S4 |
| 9 | Low | `frontmatter`: `playbooks/bug-resolution/SKILL.md` lacks `eos-origin`, `eos-owner`, `eos-review-by` | true: the other playbooks carry them | add the three keys | S4 bug-resolution |
| 10 | Low | `doc-size`: `docs/designs/bug-resolution/README.md` has 310 lines | true; the skill-assets audit already moved its DoD into `shared/dod.md` | archive or trim once no playbook step reads it | S5 |
| 11 | Low | `dup-sentence` in `docs/designs/*/gaps.md` (status lines) and `docs/roadmap/phase-2-knowledge-layer.md:3` against `docs/roadmap/INDEX.md:119` | true | keep the convention line in one gaps file and link it; link the roadmap line | S5 |

S0 load per playbook (info, cap 400 lines): pr-review 221, bug-resolution 231, feature-development 270, doc-audit 275, pr-feedback 318. feature-development still loads `references/routes-and-slices.md` (43 lines) at S0, the item the skill-assets audit ranked 12.

## What the checker does not see yet

Of the 22 mechanical checks of `audits/audit-docs.md` §4.1, the checker covers M-01 to M-04, M-07 to M-10 (the absolute-path part of M-10), M-12, M-13, M-16 (ADR status and index), M-17 (docs reachable from a file in scope) and a stale-claim part of M-15 (an "enforced now" section naming a missing `eos` tool), plus the skill-bundle checks of `audits/audit-skill-assets.md` (pointers, orphans, read-when lines, S0 load). Not built: M-05 and M-06 (cited ID prefixes and the glossary), M-11 (gitleaks, already in the pre-commit hook), M-14 (needs a facts registry), the rest of M-15, M-18, M-19, M-20 for non-skill documents' allowed keys, M-21 and M-22. The judgment checklist of the playbook (`playbooks/doc-audit/references/judgment-checklist.md`) covers what needs a reader.

## All findings

| Severity | Check | Location | Message |
|---|---|---|---|
| error | `machine-path` | `playbooks/pr-feedback/references/example-feedback-sheet.md:12` | absolute machine path (drive path); use $EOS_CORE, <Vault> or a git-ignored local/ file |
| error | `path` | `docs/standards/evaluation/formats-and-runner.md:7` | 'evals/evals.json' does not exist; fix the path or mark it planned or Vault |
| error | `path` | `docs/standards/evaluation/formats-and-runner.md:140` | 'evals/fixtures/' does not exist; fix the path or mark it planned or Vault |
| error | `path` | `docs/standards/playbook-authoring/branching-and-exceptions.md:25` | 'evals/failure-modes.md' does not exist; fix the path or mark it planned or Vault |
| error | `path` | `docs/standards/playbook-authoring/definition-of-done.md:12` | 'evals/coverage.md' does not exist; fix the path or mark it planned or Vault |
| error | `path` | `docs/standards/playbook-authoring/definition-of-done.md:48` | 'evals/failure-modes.md' does not exist; fix the path or mark it planned or Vault |
| error | `path` | `docs/standards/playbook-authoring/gates-and-evidence.md:74` | 'evals/failure-modes.md' does not exist; fix the path or mark it planned or Vault |
| warn | `doc-size` | `docs/designs/bug-resolution/README.md:1` | 310 lines, over 300; split it or move detail to a file read on demand |
| warn | `dup-sentence` | `docs/designs/code-review/gaps.md:3` | sentence also in docs/designs/bug-resolution/gaps.md:3; keep one and link it (R-SSOT-01): "status is open (with the file where the fix belongs) or reso..." |
| warn | `dup-sentence` | `docs/designs/feature-development/gaps.md:3` | sentence also in docs/designs/bug-resolution/gaps.md:3; keep one and link it (R-SSOT-01): "status is open (with the file where the fix belongs) or reso..." |
| warn | `dup-sentence` | `docs/designs/feature-development/gaps.md:5` | sentence also in docs/designs/code-review/gaps.md:5; keep one and link it (R-SSOT-01): "status: candidate — re-derived from field runs when its phas..." |
| warn | `dup-sentence` | `docs/roadmap/phase-2-knowledge-layer.md:3` | sentence also in docs/roadmap/INDEX.md:119; keep one and link it (R-SSOT-01): "harness memory stays machine-local and is triaged weekly (r4..." |
| warn | `dup-sentence` | `playbooks/_shared/host-github.md:3` | sentence also in playbooks/_shared/host-bitbucket.md:3; keep one and link it (R-SSOT-01): "replaces run-contract v0.2 §10 create and errors, which now ..." |
| warn | `dup-sentence` | `playbooks/_shared/host-github.md:19` | sentence also in playbooks/_shared/host-bitbucket.md:19; keep one and link it (R-SSOT-01): "save a redacted extract (run contract §4a) to <run>/evidence..." |
| warn | `dup-sentence` | `playbooks/_shared/host-github.md:38` | sentence also in playbooks/_shared/host-bitbucket.md:33; keep one and link it (R-SSOT-01): "each write is one outward item with the owner's answer (shar..." |
| warn | `dup-sentence` | `playbooks/_shared/host-github.md:40` | sentence also in playbooks/_shared/host-bitbucket.md:35; keep one and link it (R-SSOT-01): "create a pr: first list the open prs of the source branch (§..." |
| warn | `dup-sentence` | `playbooks/feature-development/assets/go-ahead.md:8` | sentence also in playbooks/bug-resolution/assets/go-ahead.md:7; keep one and link it (R-SSOT-01): "risks and side effects: {consumers, flags, data, adjacent fl..." |
| warn | `dup-sentence` | `playbooks/feature-development/assets/ship.md:14` | sentence also in playbooks/bug-resolution/assets/ship.md:12; keep one and link it (R-SSOT-01): "2.{n} open the pr of {repository} as rendered: base {pr_base..." |
| warn | `dup-sentence` | `playbooks/feature-development/references/ac-verify.md:7` | sentence also in playbooks/_shared/ac-verify.md:23; keep one and link it (R-SSOT-01): "a browser run against a server started from another tree pro..." |
| warn | `dup-sentence` | `playbooks/feature-development/references/ac-verify.md:8` | sentence also in playbooks/_shared/ac-verify.md:24; keep one and link it (R-SSOT-01): "one health probe: the environment map's probe, or a page loa..." |
| warn | `dup-sentence` | `playbooks/feature-development/references/ac-verify.md:14` | sentence also in playbooks/_shared/ac-verify.md:30; keep one and link it (R-SSOT-01): "specs go to the repro folder (git-ignored there, or left unc..." |
| warn | `dup-sentence` | `playbooks/feature-development/references/ac-verify.md:15` | sentence also in playbooks/_shared/ac-verify.md:31; keep one and link it (R-SSOT-01): "it goes back to the fix step with the failing runs as eviden..." |
| warn | `dup-sentence` | `playbooks/feature-development/references/ac-verify.md:16` | sentence also in playbooks/_shared/ac-verify.md:32; keep one and link it (R-SSOT-01): "team skill (ac_verify bound): prepare the inputs its adapter..." |
| warn | `dup-sentence` | `playbooks/feature-development/SKILL.md:29` | sentence also in playbooks/bug-resolution/SKILL.md:43; keep one and link it (R-SSOT-01): "it prints the project id, the repository key and the scope p..." |
| warn | `dup-sentence` | `playbooks/feature-development/SKILL.md:86` | sentence also in playbooks/bug-resolution/SKILL.md:90; keep one and link it (R-SSOT-01): "sync the vault only when project.yaml says remote: allowed: ..." |
| warn | `dup-sentence` | `playbooks/pr-feedback/SKILL.md:126` | sentence also in playbooks/bug-resolution/SKILL.md:89; keep one and link it (R-SSOT-01): "then close the run (contract §5): status: done or partial, n..." |
| warn | `dup-sentence` | `playbooks/pr-review/SKILL.md:30` | sentence also in playbooks/bug-resolution/SKILL.md:43; keep one and link it (R-SSOT-01): "run node "$eos_core/tools/which-lite.mjs" in the working dir..." |
| warn | `dup-sentence` | `playbooks/pr-review/SKILL.md:72` | sentence also in playbooks/feature-development/SKILL.md:74; keep one and link it (R-SSOT-01): "re-read what the host stored and compare it with the rendere..." |
| warn | `dup-sentence` | `playbooks/pr-review/SKILL.md:78` | sentence also in playbooks/feature-development/SKILL.md:85; keep one and link it (R-SSOT-01): "close with g-learn (contract §5, [r-learn-01]), then close t..." |
| warn | `frontmatter` | `playbooks/bug-resolution/SKILL.md:1` | metadata lacks eos-origin, eos-owner, eos-review-by |
| warn | `index-orphan` | `docs/designs/playbook-references.md:1` | no file in scope links to it; add an INDEX row or archive it |
| warn | `read-when` | `playbooks/bug-resolution/SKILL.md:34` | the pointer to 'references/review-brief.md' does not say when to read it |
| warn | `read-when` | `playbooks/feature-development/SKILL.md:67` | the pointer to 'references/ac-verify.md' does not say when to read it |
| info | `s0-load` | `playbooks/bug-resolution/SKILL.md:40` | S0 load 231 lines (SKILL.md 102; shared/run-contract.md 129), cap 400 |
| info | `s0-load` | `playbooks/doc-audit/SKILL.md:27` | S0 load 275 lines (SKILL.md 107; shared/run-contract.md 129; shared/estimating.md 39), cap 400 |
| info | `s0-load` | `playbooks/feature-development/SKILL.md:25` | S0 load 270 lines (SKILL.md 98; shared/run-contract.md 129; references/routes-and-slices.md 43), cap 400 |
| info | `s0-load` | `playbooks/pr-feedback/SKILL.md:25` | S0 load 318 lines (SKILL.md 143; shared/run-contract.md 129; references/comments-capture.md 46), cap 400 |
| info | `s0-load` | `playbooks/pr-review/SKILL.md:27` | S0 load 221 lines (SKILL.md 92; shared/run-contract.md 129), cap 400 |

# Plan 019: the ticket-tester playbook, built from its PRD

Status: approved by the owner on 2026-11-07 (session engineering-os-31, "Siga em frente e implemente" on the decision sheet: items 1 to 6 at their recommendations). Size L: two slices; each stops for the owner (R-DEL-02).

## Goal

`playbooks/ticket-tester/` implements every `TT-…` rule of [docs/prd/ticket-tester/](../../docs/prd/ticket-tester/README.md), and each rule's "Implemented in" names the step or file that holds it.

## Decisions (the owner's answers, 2026-11-07)

| # | Open question | Choice |
|---|---|---|
| 1 | 2, 3: no build or API binding | The build is the repository's build script, else the typecheck; the API is reached as the environment map says. Both are defaults on the scope line; no new binding. |
| 2 | 4: estimate and stop point | The estimate is the sum of the planned phases, `probable`; `stop_at_min` is 1.5 × that estimate counted from the scope line. `shared/estimating.md` gains a "ticket test" row with no median yet. |
| 3 | 8: a pre-existing red test | `PASS WITH NOTES`, as the PRD's verdict table says. |
| 4 | 7: base runs | Mandatory for every spec the tester writes and for every implementer's test cited as a row's proof. |
| 5 | 10: where the verdict goes | The ticket comment only. |
| 6 | 14: writes to a shared QA environment | Each is an `X-SAFETY` stop; no binding. |
| — | 6, 13, 15 | The PRD's defaults: G-ASK is a playbook-level tightening; adding the specs to a repository is a later small feature-development delivery; `AC-n.k` joins `shared/ac-verify.md` §4. |

Open, out of scope: 5 (baseline scan), 9 (one shared proof method), 11 (pixel diff), 12 (accessibility).

## Slices

| Slice | Content | Estimate |
|---|---|---|
| 1 | `SKILL.md`, `assets/` (plan sheet, final sheet, report), `references/` (test plan, checks and proofs, layout, an example final sheet); `AC-n.k` in `shared/ac-verify.md`; the estimating row; PRD "Implemented in" and open questions; the PRD index, the playbook chooser and the `TT` prefix; the cockpit gate map with its test; one final review | 150 min |
| 2 | The seven eval cases of [metrics.md](../../docs/prd/ticket-tester/metrics.md) on the shelf fixture | to estimate at its start |

Out of scope: installing the skill into the owner's skills folder, new shared bindings, any push.

Done when (slice 1):
1. `node tools/prd/build.mjs --check` exits with 0 errors and no `TT-…` rule says `planned`.
2. `node tools/doc-audit/check.mjs playbooks/ticket-tester` reports 0 errors and no `skill-size` warning.
3. `tools/install-skill.mjs` installs the playbook into a temporary folder without error, and the new `progress.mjs` test passes after failing first.
4. The final review records `review: N/5` with no open Critical or High.

## Log

- 2026-11-07: plan written; slice 1 started.
- 2026-11-07, slice 1 built: `playbooks/ticket-tester/` (SKILL.md, 3 assets, 4 references), `AC-n.k` in `_shared/ac-verify.md` §4, the "ticket test" line in `_shared/estimating.md`, the stop point in `_shared/run-contract.md` §6, a ticket-tester row in `_shared/merged-subject.md` §2, PRD "Implemented in" for every `TT-…` rule, the decisions in the PRD's open questions, index and chooser rows, the `TT` prefix, `/ticket-tester` in the README, and `GATE_MILESTONES` (G-PLAN → planned, G-AC → verified; G-REPORT maps to no stage, since the close already shows), with a test that failed first. To keep SKILL.md under 4,000 tokens, the verdict table lives in `references/checks-and-proofs.md` §5.
- Final review: round 1 found 0 Critical, 5 High, 6 Medium, 3 Low, all fixed: no base stack for the base runs; trees never removable; a re-rendered comment posted unseen; a G-REPORT that could not pass; the "no UI runner" case missing; and Mediums on evidence IDs, X-REPEAT as an exit, the P3 environment stop, the tracker slot, merged-subject routing and plan-sheet numbering. Round 2 found 13 of 14 fixed, plus 1 new High (a merged PR's merge base is the subject itself, so the base became the first parent), 1 Medium (ports) and 2 Low, all fixed. Round 3: 0 Critical, 0 High, 0 Medium, 0 Low. `review: 3/5`.
- Checks: `tools/prd/build.mjs --check` gives 0 errors over 93 pages and 560 rules, with no `TT-…` rule `planned`. Doc-audit over the playbook, its PRD and the touched shared files: 0 errors, no `skill-size` warning; one `s0-load` warning remains, since S0 loads about 12,000 tokens against a 6,000 cap and `shared/run-contract.md` alone is 6,367 (every playbook has this warning). `install-skill.mjs` installs 23 files with `disable-model-invocation: true`. Tests importing the touched files: 341, with 340 passing, 1 skipped and 0 failing. Next: slice 2 (evals) on the owner's yes.
- 2026-11-07, owner: "pode instalar a skill … commitar push e fechar a sessão". The user-level skills folder already held `ticket-tester`, installed at 19:31; `install-skill.mjs --check` reports it in sync with `0c36aa1`, so it can be run now as `/ticket-tester`. Session closed; slice 2 waits for the owner's yes.

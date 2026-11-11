# Plan 042: `--hyper`, one delivery end to end without asking

Status: slice 1 built. Owner yes: 2026-11-10, "Siga em frente e implemente", on the decision sheet of this session. Before it, the owner chose the recommended answer to each of four questions: push and PR only outward; take the recommended option and log it; delivery playbooks only; one delivery, with the budget as a hard stop. Size L: three slices, each with its own yes. The owner's review of the sheet is the design review. Decision: [ADR-0015](../../docs/decisions/ADR-0015-hyper-mode.md).

## Why

The owner wants to start a piece of work with `--hyper`, from start-work or from any delivery playbook, and get it done without being asked. Autonomy existed only in pieces: bug-resolution's pilot passes G2 only (ADR-0014), feature-development pushes and opens its PR without asking only when the plan's answer asked for the PR, and start-work always stops at its menu.

## Rule change, today vs proposed (R-DEL-06)

| Rule | Today | Proposed |
|---|---|---|
| R-SCOPE-01 | A playbook's autonomous mode is a standing yes for the sheets that meet its conditions | Unchanged; `--hyper` is named as one such mode |
| R-ASK-01 | What does not block goes on the plan as an open question, never as a silent default | Under `--hyper` it takes the recommended option, recorded as assumed and listed at the hand-back |
| R-OUT-01, GT-03 | No outward action without the owner's request in the session; a standing approval covers no outward action | `--hyper` is that request, and that stated condition, for its run's push and PR only, in the session that asked, under the ship conditions of `sheets.md` §5a |
| R-DEL-02 | Stop at each slice end and at 1.5× the estimate | Unchanged; hyper never overrides it |

## Decisions

- D1. `playbooks/_shared/hyper.md` holds the mode once: where it applies, what it records, what goes outward, what still stops. The rules, GT-03 and `sheets.md` §5a point to it.
- D2. Records go on existing ledger kinds: `answer` with `sheet: hyper`, `item: mode | revoked`, and `assumed: true` on a real choice. The ledger keeps extra fields, so no code change is needed (confirmed: `tools/run-state/ledger.mjs` KINDS, "Extra fields are kept").
- D3. Outward items reuse §5a's "Push and PR asked at the go-ahead": its conditions, its fallback and its same-session limit.
- D4. Ignored, with one line, by housekeeping, cron, alert-resolution and pr-review.

## Slices

1. Design and rules: ADR-0015, `shared/hyper.md`, the clauses in `rules/core.md`, GT-03, `sheets.md` §5a, the indexes. Markdown only.
2. Playbooks: start-work reads `--hyper`, takes the menu's recommended option without stopping and passes the flag on. Each of the six delivery playbooks gets a line naming its gates and pointing to `shared/hyper.md`, plus the assumed decisions slot in its ship or closing template. The four other playbooks get the ignore line. Skill and budget tests. Coordinate `playbooks/run-audit/*` with the plan 040 session.
3. Records and cockpit: `ledger.mjs validate` checks that a `sheet: hyper` line has `standing: true`; the cockpit shows a hyper badge on the run's card and its assumed decisions.

Out of scope: housekeeping, cron, alert-resolution, pr-review; crossing a slice or delivery; safety nets (R-SAFE-01); approving, requesting changes and merging; outward actions other than the push and the PR.

## Open questions (answered 2026-11-10, with the yes to slices 2 and 3)

- a. pr-feedback under `--hyper`: it fixes and pushes; replies, resolutions and the description update wait. Answer: yes.
- b. "modo autônomo": an alias of `--hyper`, with bug-resolution's `references/autonomous.md` absorbed. Answer: alias.
- c. The PR under `--hyper`: a draft. Answer: draft.

## Slice 2 decisions

- D5. What the mode does at each playbook's gates lives in `shared/hyper.md` §5, and each `SKILL.md` points to it in one line. This was first a line per playbook. The review and the size budgets (EFF-29) moved it, because start-work had 14 tokens left and feature-development 7. bug-resolution's stop list stays at its step 15.
- D6. The PR opens as a draft through each host file's draft option (GitHub `--draft`; Bitbucket `"draft": true`, probable until first run). The final message gets an **Assumed decisions** slot, and so do the two ship sheets.

## Slice 3 decisions

- D7. `ledger.mjs` refuses a hyper mode line that is not standing, an `assumed: true` line that is not standing, and an assumed line with no `option`.
- D8. The cockpit reads `mode` and `assumed` from the answer lines (`modeOf` in `sources/runs.mjs`; a pilot `autonomous` mode line counts). It shows a "hyper" pill on the run row and an "Assumed for you" box in the run body. It labels a standing answer "hyper: …", never "your answer".

## Done when (slice 1)

1. ADR-0015 and this plan exist, and the owner reviewed the sheet; the combined diff has passed the review with no Critical or High open.
2. The clauses and `shared/hyper.md` are written, with each fact in one place (R-SSOT-01).
3. The playbook skill and budget tests pass, the doc-audit check passes on the changed files, and `ledger.mjs validate` accepts a run with `sheet: hyper` and `assumed: true` lines.

## Log

- 2026-11-10: read-only investigation, four owner answers, decision sheet, owner yes. Peer sessions engineering-os-ee (plan 041) and engineering-os-88 (plan 040) confirmed that they have no overlap.
- 2026-11-10, slice 1 built: ADR-0015, `playbooks/_shared/hyper.md`, the clauses of R-SCOPE-01, R-ASK-01 and R-OUT-01, GT-03, `sheets.md` §5a, the rules and ADR indexes, a note on ADR-0014. `ledger.mjs validate` accepts `sheet: hyper` and `assumed: true` answer lines on a scratch run (confirmed). Tests: 312 in tools/playbooks, doc-audit and run-state; 307 pass, 1 fail, 4 todo, before and after the review fixes. The failure is budget.test's run-contract byte ceiling: run-contract.md is 35465 bytes at HEAD 98fd230, untouched by this plan, so it is not this plan's failure. Doc-audit check on the 9 changed files: 0 findings.
- 2026-11-10, review 1/5 (independent, read-only): 2 High, 5 Medium, 3 Low. High: (1) the mode could record a standing A on an outward item other than push and PR, such as ticket-tester's report comment, which §5a would then post; (2) the text no longer told an assumable choice from a decision only the owner can give. Fixed: outward items get no answer line from the mode; decisions only the owner can give are defined and stop. Also fixed: a passing mention asks for nothing; the mode is ignored until each playbook names its gates in slice 2; a playbook with no ship gate pushes nothing; an assumed decision is not a deviation; a draft PR until question c is answered; ADR-0015 records that it reverses ADR-0014's rejected alternative for hyper only, and the precedence when both modes are asked for; R-OUT-01 and R-ASK-01 point to `hyper.md`; a later slice needs the mode asked again. Left: the 1.5× budget stop is measured against an estimate the mode approves itself (Low, accepted: the estimate is printed on the plan sheet).
- 2026-11-10: slice 1 committed as b2b4415. The owner answered a to c with the recommended options and said yes to slices 2 and 3 ("finalize o que ficou pendente e commite"). Peers cleared run-audit (plan 040) and the cockpit files (plan 041).
- 2026-11-10, slice 2 built: hyper-mode.test.mjs first (7 red), then hyper.md, the eleven SKILL.md files, bug-resolution's phases, assets and example, `references/autonomous.md` removed, ADR-0014 status, the bug-resolution PRD. Review 1/5 (independent, read-only): 1 High, 6 Medium, 5 Low. High: G-VALIDATE passed with a Critical or High left, so push and PR would run after an unfinished review. Fixed, with the Mediums:
  - G-ASK stops on a blocker;
  - start-work may pick pr-feedback as option 1, and its closing table carries the list;
  - ticket-tester's item 4 push to another author's PR and its design rows wait;
  - run-audit never answers C (a label);
  - the Assumed decisions slots;
  - RUN-GATE-07.
  Also fixed, the Lows: draft options in the host files, `sheet: autonomous` in Read when, bug-resolution's outward line, feature-development's Never line, and wording the shortening had changed. The per-playbook text moved to hyper.md §5 (D5).
- 2026-11-10, slice 3 built: hyper-records.test.mjs, sources/mode.test.mjs and a runs view test first (red), then `ledger.mjs` checkEntry, `modeOf` and `answerLabel` in `sources/runs.mjs`, the contract's `mode` and `assumed`, the pill and box in `web/js/ui/runs.js`, `.pill.hyper`. Full suite at the slice 2 tree: 1725 tests, 1719 pass, 1 fail (the run-contract ceiling, at HEAD 98fd230 too), 4 todo.
- 2026-11-10, review: slice 2 recheck and slice 3 review in one pass (independent, read-only).
  - Slice 2: the High is fixed and nothing new is Critical or High. One Medium, fixed: "a gate not named here" now reads "a human gate"; an evidence gate is never passed by the mode.
  - Slice 3: 2 Medium and 2 Low, all fixed with tests first:
    - a standing answer reads "hyper" only while a mode line is on, so the owner's §5a PR words stay "your answer";
    - `answeredAfter` (runs.mjs) and `waitMinutes` (analytics.mjs) count only the owner's reply, through `ownerReplied`, now exported from ledger.mjs;
    - the pill's tooltip names the pilot's narrower pass;
    - readRun is tested end to end.
  - Final full suite: 1729 tests, 1722 pass, 2 fail, 1 skipped, 4 todo. The fails are the run-contract ceiling (HEAD 98fd230) and "a huge message is cut before it is redacted" (tools/cockpit/message.test.mjs, a timing test plan 041 also logged; it passes when rerun alone, 4/4). Neither is this plan's.
  - Not done: the cockpit at port 4317 still serves the committed code until it restarts; it is the owner's process.

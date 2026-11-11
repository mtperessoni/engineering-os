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

## Open questions

- a. pr-feedback under `--hyper` fixes and pushes; its replies and resolutions wait, as the owner's answer on outward actions says. Confirm that this is the intended behaviour for pr-feedback. Needed before slice 2.
- b. Does "modo autônomo" become an alias of `--hyper`, with bug-resolution's `references/autonomous.md` absorbed, or does the pilot stay as its own narrower mode? Recommended: alias, so there is one mode. Needed before slice 2.
- c. Under `--hyper`, is the PR opened as a draft, or ready for review? Recommended: draft, because a reviewer should not be pinged before the owner has read the assumed decisions. Until it is answered, `shared/hyper.md` opens a draft, the safer of the two. Needed before slice 2.

Until slice 2, no playbook names its gates for the mode, so `--hyper` is announced as ignored and changes no run (`shared/hyper.md` §1).

## Done when (slice 1)

1. ADR-0015 and this plan exist, and the owner reviewed the sheet; the combined diff has passed the review with no Critical or High open.
2. The clauses and `shared/hyper.md` are written, with each fact in one place (R-SSOT-01).
3. The playbook skill and budget tests pass, the doc-audit check passes on the changed files, and `ledger.mjs validate` accepts a run with `sheet: hyper` and `assumed: true` lines.

## Log

- 2026-11-10: read-only investigation, four owner answers, decision sheet, owner yes. Peer sessions engineering-os-ee (plan 041) and engineering-os-88 (plan 040) confirmed that they have no overlap.
- 2026-11-10, slice 1 built: ADR-0015, `playbooks/_shared/hyper.md`, the clauses of R-SCOPE-01, R-ASK-01 and R-OUT-01, GT-03, `sheets.md` §5a, the rules and ADR indexes, a note on ADR-0014. `ledger.mjs validate` accepts `sheet: hyper` and `assumed: true` answer lines on a scratch run (confirmed). Tests: 312 in tools/playbooks, doc-audit and run-state; 307 pass, 1 fail, 4 todo, before and after the review fixes. The failure is budget.test's run-contract byte ceiling: run-contract.md is 35465 bytes at HEAD 98fd230, untouched by this plan, so it is not this plan's failure. Doc-audit check on the 9 changed files: 0 findings.
- 2026-11-10, review 1/5 (independent, read-only): 2 High, 5 Medium, 3 Low. High: (1) the mode could record a standing A on an outward item other than push and PR, such as ticket-tester's report comment, which §5a would then post; (2) the text no longer told an assumable choice from a decision only the owner can give. Fixed: outward items get no answer line from the mode; decisions only the owner can give are defined and stop. Also fixed: a passing mention asks for nothing; the mode is ignored until each playbook names its gates in slice 2; a playbook with no ship gate pushes nothing; an assumed decision is not a deviation; a draft PR until question c is answered; ADR-0015 records that it reverses ADR-0014's rejected alternative for hyper only, and the precedence when both modes are asked for; R-OUT-01 and R-ASK-01 point to `hyper.md`; a later slice needs the mode asked again. Left: the 1.5× budget stop is measured against an estimate the mode approves itself (Low, accepted: the estimate is printed on the plan sheet).

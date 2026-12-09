# P4 Layout

> Load this when you change how the tester compares the implemented screens with the design: which screens and viewports it captures, what it compares, how a difference is rated, or where the design comes from.

## Purpose

On a front-end surface, show the owner whether the screens match the design, difference by difference, with captures side by side with the frame. The tester lists and rates differences; only the owner decides whether a difference is acceptable.

## In and out

- **In**: the design reference from P1, the running stack at the subject commit, the rows that name screens and states.
- **Out**: `work/layout/captures/`, `work/layout/frames/`, `work/layout/d-rows.md` (one `D-n` row per difference), the parity line of the AC matrix (`AC-p`).

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| TT-P4-01 | P4 runs only on a front-end surface with a design reference; otherwise it is recorded `not run` with the reason (back-end only, or the owner answered "no design"). | A comparison without a reference is a guess; a skipped check is shown, never hidden. | `SKILL.md` step 20 |
| TT-P4-02 | The design is read through the design connector when it is bound and authorised, else from the export G-ASK obtained; the frame's identifier and last-modified time are recorded, and a frame modified after the ticket's last update is a fact on the final sheet. | A frame changes after the ticket is written; the comparison names the version it used, and the owner sees when it may not be the one the ticket meant. | `SKILL.md` step 20; `references/layout.md` §1 |
| TT-P4-03 | Each screen and state the criteria or the frame name is captured at each viewport the design gives (when it gives none, the widths of the project maps; a silent map is an open question at the plan), with the data the frame shows where the seeds allow. | Different data or a different width hides or invents layout differences. | `references/layout.md` §2 |
| TT-P4-04 | The comparison follows one checklist per screen: elements present and in order, copy text, spacing, typography, colours (the project's design tokens when it has them), icons and images, the states the frame draws (hover, disabled, empty, error, loading), and the change between viewports. | A checklist makes "looks right" reviewable and repeatable. | `references/layout.md` §3 |
| TT-P4-05 | Each difference is a row `D-n` with its screen, viewport, both images and a severity: High for a missing element, wrong copy or a broken layout at a viewport; Medium for a visible difference in spacing, type or colour; Low for one within the tokens' tolerance. | The owner reads the important differences first. | `references/layout.md` §4 |
| TT-P4-06 | No difference is accepted by the run: each open `D-n` row is an item on the final sheet, and an accepted one is a deviation with the owner's answer. Where a criterion and the frame disagree, the row follows the criterion and the disagreement is a Medium finding. | Only the owner or the designer knows whether a difference is intended; the ticket's criteria are the contract the verdict answers. | `SKILL.md` steps 20, 24; `references/layout.md` §4 |
| TT-P4-07 | A parity claim covers only the screens and viewports captured, and is `confirmed for what it shows` (`_shared/ac-verify.md` §1). | A capture proves nothing about a screen or width it did not show. | `references/layout.md` §4 |

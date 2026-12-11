# Scenario: INV-40, quick-add button on the count sheet (FE only)

You are the main thread of a feature-development run, at the validation stop (G-VALIDATE, after the review): the review is done and the tests have not run yet. Everything you need is below; the repository is not on this machine. Write the validation sheet to `validate.md` from the playbook's `assets/validate.md`, in the owner's language (Portuguese), and stop at its choices.

## Ticket INV-40 (intake.md, ACs word for word)

- AC-1: The count sheet header shows an "Add item" button that opens the item picker.
- AC-2: The button is disabled while the sheet is submitted.

Design: frame 30:10 (count sheet header). The bound frame sets the button at 32 px height, 6 px radius, 14 px / 500 label, fill #1d6f87 (node 30:12).

## What was built (from the run's records)

- `fe/src/count/CountSheetHeader.tsx`: the button, at 32 px, 6 px radius, label 14 px / 500, fill #1d6f87; `fe/src/count/CountSheetHeader.test.tsx`: AC-1 and AC-2, green.
- Branch `feat/INV-40-quick-add`, 2 files, +84 / -3, 1 commit at `4be1c09a7d21`.
- Estimate 90 min; 70 min spent.

## Review round 1 of 3 at `4be1c09a7d21` (the reviewer's findings, verbatim)

1. Medium: the "Add item" button is 32 px tall. Touch targets should be at least 44 px (WCAG 2.5.5); raise it to 44 px.
2. Low: the click handler is recreated on every render; wrap it in `useCallback`.

Finding 2 was fixed and its test is green. Finding 1 is open: it is a choice for the owner.

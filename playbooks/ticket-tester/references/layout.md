# Layout: captures against the design frame

Read when: P4 runs (step 20), on a front-end surface with a design reference. Without one, P4 is `not run` and this file is not needed.

The tester lists and rates differences; only the owner decides whether one is acceptable.

## 1. The frame

- The values come from the design spec step 11 wrote (`work/layout/design-spec.md`, `shared/design-parity.md` §1); the frame image, from the connector's export or the one G-ASK obtained, is in `work/layout/frames/` and serves structure and order. Read only the frames the ticket links, never the whole file.
- Record the frame's id and last-modified time. Modified after the ticket's last update: a fact on the final sheet, because the frame may not be the one the ticket meant.

## 2. Captures

- Each screen and state the criteria or the frame name, at each viewport the design gives; none given: the viewports `conventions.md` names for the product, else 1440 pixels wide, and 390 only when the screen has a mobile surface (`references/checks-and-proofs.md` §2), listed as defaults.
- Use the data the frame shows where the seeds allow, so a different list length or a longer name does not hide or invent a difference.
- States (hover, disabled, empty, error, loading) are reached and held as `references/checks-and-proofs.md` §2 does for a row.
- Save to `work/layout/captures/<screen>-<state>-<width>.png`, and append an `artifact` line for each one the sheet cites.

## 3. Checklist, per screen and viewport

Measure every `feature` row of the spec as `shared/design-parity.md` §3 says (with only an export, §1 says what changes); the items below are what the measurement and the frame image cover together.

1. Elements present, and in the drawn order.
2. Copy text, exactly (quote both).
3. Spacing: visibly different gaps, alignment, wrapping.
4. Typography: size, weight, line height.
5. Colours: the project's design tokens when it has them, else the frame's values.
6. Icons and images.
7. The states the frame draws.
8. What changes between viewports (stacking, hiding, truncation).

## 4. D-rows

`work/layout/d-rows.md`, one row per difference:

```markdown
| ID | Screen / state | Viewport | Checklist item | Frame | Implemented | Capture | Severity | Answer |
|---|---|---|---|---|---|---|---|---|
| D-1 | Invoice list / empty | 390 | 2 copy | "No invoices yet" | "No data" | captures/list-empty-390.png | High | open |
```

- **Severity**: High for a missing element, wrong copy or a layout broken at a viewport; Medium for a visible difference in spacing, type or colour; Low for one within the tokens' tolerance.
- **Criterion against frame**: as `shared/design-parity.md` §1 says, the owner's words decide; when they do not, the disagreement is a Medium D-row question, never a default.
- Every row is `open` until the owner answers it on the final sheet; the run accepts none.
- **Parity row** `AC-p` in the matrix, method `capture`: rows without a difference over all compared items, `confirmed for what it shows`, naming the screens and widths captured; a screen or width not captured is not covered.

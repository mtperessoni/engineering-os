# Layout: design parity by values

Read when: P4 runs (step 20), on a front-end surface with a design source. Without one, `verification/design-parity.md` says `User-facing UI: no` or `Design source: none`, and this file is not needed.

The tester measures and lists differences; only the owner decides whether one is acceptable. How the values are read, measured and compared, the tolerance included, is `shared/design-parity.md` §1 and §3; this file adds what a tester records.

## 1. The source

- The values come from the design spec step 11 wrote (`work/layout/design-spec.md`, `shared/design-parity.md` §1); the frame image, from the connector's export or the one the go-ahead obtained, is in `work/layout/frames/` and serves structure and order only. Read only the frames the ticket links, never the whole file.
- Record the source's version (a frame's id and last-modified time). Modified after the ticket's last update: a fact on the final sheet, because the frame may not be the one the ticket meant.

## 2. What is measured

- Each touched screen in each state and at each breakpoint the design draws or a criterion names; a state the design does not draw against the bound design system's tokens, else a "not covered" row with its reason (plan 076, decision 6). No breakpoint given: the viewports `conventions.md` names for the product, else 1440 pixels wide, and 390 only when the screen has a mobile surface (`references/checks-and-proofs.md` §2), listed as defaults.
- Use the data the frame shows where the seeds allow, so a different list length or a longer name does not hide or invent a difference.
- States (hover, disabled, empty, error, loading) are reached and held as `references/checks-and-proofs.md` §2 does for a row.
- The measurement is a parity spec per screen, as `shared/design-parity.md` §3 says, run through `verify.mjs checks --e2e` at the tested SHA so `checks.mjs design` finds it stamped; its captures go to `work/layout/captures/<screen>-<state>-<width>.png`, with an `artifact` line for each one the sheet cites.
- **Criterion against frame**: as `shared/design-parity.md` §1 says, every difference is a Medium D-row question to the owner showing both sides (the criterion's wording or value, the frame's value, the frame link or capture path), "owner decides", no recommendation, never settled by the owner's general words or by an answer that names no option, and never a default. Found while proving, it is asked at once, not left for the final sheet.

## 3. The parity record

`verification/design-parity.md` (`shared/design-parity.md` §6): the source by role, one row per screen, state and breakpoint with its parity spec, or "not covered" with its reason. `checks.mjs design` reads it at G-AC.

## 4. D-rows

`work/layout/d-rows.md`, one row per difference outside the tolerance (a value, a missing or extra element, an order difference), the columns `checks.mjs verdict` reads:

```markdown
| ID | Screen / state | Viewport | Property | Design | Measured | Capture | Severity | Answer |
|---|---|---|---|---|---|---|---|---|
| D-1 | Invoice list / empty | 390 | copy | "No invoices yet" | "No data" | captures/list-empty-390.png | High | open |
```

- **Severity**: High for a missing element, wrong copy or a layout broken at a viewport; Medium for a value outside the tolerance (spacing, size, type, colour, radius). A value within the tolerance is not a difference and gets no row (`shared/design-parity.md` §3).
- Every row is `open` until the owner answers it on the final sheet; the run accepts none.
- **Parity row** `AC-p` in the matrix: the screens, states and breakpoints measured with no difference over the total, naming the parity specs; a state or breakpoint not measured is named as not covered.

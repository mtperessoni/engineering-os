# Layout: design parity by values

Read when: P4 runs, on a front-end surface with a design source. Without one, `verification/design-parity.md` says `User-facing UI: no` or `Design source: none`, and this file is not needed. Either way, the base batch follows (`references/checks-and-proofs.md` §2).

The tester measures and lists differences; only the owner decides whether one is acceptable, so the run accepts no difference. How the values are read, measured and compared, the tolerance included, is `shared/design-parity.md` §1 and §3; this file adds what a tester records.

## 1. The source

- The values come from the design spec the plan wrote (`work/layout/design-spec.md`, `references/test-plan.md` §4, `shared/design-parity.md` §1); the frame image, from the connector's export or the one the go-ahead obtained, is in `work/layout/frames/` and serves structure and order only.
- Record the source's version (a frame's id and last-modified time). Modified after the ticket's last update: a fact on the final sheet, because the frame may not be the one the ticket meant.

## 2. What is measured

- Each touched screen in each state and at each breakpoint its bound frames show; a state no frame shows as `shared/design-parity.md` §1 says. No breakpoint given: the viewports `conventions.md` names for the product, else 1440 pixels wide, and 390 only when the screen has a mobile surface (`references/checks-and-proofs.md` §2), listed as defaults. A re-test compares the screens `references/test-plan.md` §7 names.
- Use the data the frame shows where the seeds allow, so a different list length or a longer name does not hide or invent a difference.
- States (hover, disabled, empty, error, loading) are reached as `shared/design-parity.md` §3 step 1 says, and held until their values are read: a state that resolves before the read is measured as `not covered`, never as the settled screen.
- The measurement is a parity spec per screen, as `shared/design-parity.md` §3 says, run through `verify.mjs checks --e2e` at the tested SHA so `checks.mjs design` finds it stamped; its captures go to `work/layout/captures/<screen>-<state>-<width>.png`, with an `artifact` line for each one the sheet cites.
- **Criterion against frame**: each difference is a Medium D-row, asked as `shared/design-parity.md` §1 says: D-{n} {Property}: the criterion says {its wording or value}; the frame says {its value}, at {frame link or capture path}. (owner decides)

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

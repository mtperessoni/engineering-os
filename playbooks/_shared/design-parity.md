# Design parity: build and measure against the design's values

Read when: a run changes or tests a user-facing screen (feature-development Map, Build and Tests; ticket-tester's design source and layout; bug-resolution when the symptom or the fix shows in the UI), or writes `verification/design-parity.md`, the record `checks.mjs design` reads.

**The bar** is [R-PROOF-01] P-DESIGN (layout included), on every touched screen, on its bound frames, at the states and widths those frames show (plan 079, decision 4). A parity spec that the project's e2e runner executes proves it at the shipping SHA (§3). `checks.mjs design` (inside `checks.mjs proof`, the proof gate's refusal) refuses while a listed screen, state or breakpoint has no parity spec that `verify.mjs` stamped green at that SHA (§6); it checks the mapping and the stamps, and the spec measures the values.

**Gotchas** (paid for):
- Compared by eye, small values slip through. Plan 061 (EFF-35, `docs/standards/playbook-authoring/efficiency.md`): executors with no design access compared captures with frame images; three loops of layout fixes followed, and the owner still found an icon colour, an inner corner radius and a subtitle size by hand. One read of the design's values for the two elements involved settled all of them at once. So the values are read once, where the design source is reachable, and every later phase measures against them.
- A whole frame or page read at once is large and buries the elements that matter: read the elements the change adds or changes (plan 061).
- A downscaled page capture does not show per-corner radii or icon details: capture those elements at scale 2 (plan 061).

## 1. The design spec

- **The source, by role.** The design source is the one the ticket links or the project binds (the `design` binding), whatever the tool:

  | Role | How its values are read | Measurable |
  |---|---|---|
  | A design tool, through its connector | the connector's per-element read (its design-context or inspect call), with its variables | yes |
  | A design tool's export (an inspect, code or tokens export) | the exported values | yes |
  | The design system's tokens (a token file, a component library's documented values) | the tokens of the components the screen uses | yes, for what the tokens define |
  | A spec in the ticket (values written in the ticket or its comments) | as written | yes, for what it states |
  | A known good commit (a visual regression with no design: the parent of the change that broke it) | the rendered values at that commit, measured as §3 does | yes |
  | An image the owner supplies (a screenshot, an exported frame image) | none | no: structure and order only, and the sheet and the record say the values were not measured |

- **Who.** The agent that holds the `design` binding reads the design, once: the Map in feature-development, the plan subagent's design source in ticket-tester, the diagnosis in bug-resolution. The main thread does not open the design context or the spec, and executors read only the spec and the frame image, not the design tool, so the design's large context is read once.
- **How.** List the elements first (the connector's metadata or outline read, when it has one), then read the values of each element the change adds or changes, never the whole frame or page. Map each design variable to the project's token when one exists.
- **Rows.** Only for the elements the change adds or changes, in each state and at each breakpoint of the next bullet. One row per element, state and breakpoint: `S-<n> | screen / state / breakpoint | element id | element (selector hint) | property: value; ... | scope`. The properties a row gives when the design defines them:
  - copy, exactly;
  - type: font size, weight, line height, colour;
  - box: width, height, padding, gap, background, border colour and width;
  - radius per corner (a segmented control's or a grouped input's inner corners differ from its outer ones);
  - icon: its name, colour and size, and the exported asset when the source gives one;
  - layout: what sits in one row, what wraps.
- **States and breakpoints** (plan 076, decision 6; plan 079, decision 4). Every state (selected, error, empty, disabled, loading, hover) and every breakpoint the bound frames show has its rows; these are the bar. A state no frame shows has no parity row: one a criterion names is proven by that criterion's end-to-end test (P-AC), and the touched areas' regression specs in the final batch guard the rest (`shared/qa.md` B3). A row whose parity spec cannot be written is named "not covered", with its reason, in the record and on the ship sheet, and the owner sees it.
- **Scope.** `feature` for an element this change owns; `system` for a component the whole app shares (a drawer header, a table row) when the plan leaves it to the design system. A `system` element is one line with no properties, and is never measured.
- **The criteria against the design** (plan 077; plans 061 and 076). Every difference between an AC and the design (its copy, or any property an AC names: size, colour, spacing, state, layout) is a question to the owner that shows both sides: the AC's wording or value, the design's value, and the design's frame link or capture path. It has no recommendation and is marked "owner decides", whichever side looks better. The owner's general words ("exactly like the design") do not settle it, because they name no side, and an answer that names no option ("ok") does not take it: `shared/sheets.md` §5a keeps it open. Where it goes: the plan sheet's open questions (feature-development), the go-ahead sheet's item 8 (bug-resolution), a D-row question (ticket-tester). Found after the plan or go-ahead (Build, QA, verify, ticket-tester proving), the run stops and asks at once rather than at the ship sheet, where the answer comes too late to change the build; until the owner names a side, nothing is built or asserted for that property.
- **Only an image.** No value rows can be written: the comparison is by image (§3 steps 2 and 3), and the sheet that reports it says so, because the values were not measured.
- **Where.** feature-development: item 6 of `work/impact-map.txt`, so Build reads it with the map. ticket-tester: `work/layout/design-spec.md`. bug-resolution: beside the diagnosis, in `work/`.
- **The frame image.** The source's export of each frame at its width, saved where the harness saves it, else the image the owner gives. It serves structure and order only; the values come from the rows.

## 2. Building from it

Build reads the rows of the elements it builds, and uses each value as written: the project's token for it when one exists, else a new token, listed as an extra file for the validation sheet when the plan does not name the token file, not a raw value the project's rules forbid. An icon is the exported one, at the row's size and colour. A row the code cannot meet (a shared component that would change for every screen) is a gap on the sheet, not an approximation, because an approximation passes a look by eye.

## 3. Measuring against it

The measurement is a **parity spec**: a test the project's e2e runner executes, written once and rerun, never a one-off script. It reaches the screen through the e2e kit's adapter where one is bound (`shared/browser-testing.md`), on whatever the product runs in (a browser, a mobile or a desktop app). Per screen, state and breakpoint the rows name:
1. Reach the state at the breakpoint's viewport, then read each `feature` row's element's rendered values through the adapter (the platform's computed style and the element's bounds): every property the row gives, the four corner radii included. Assert each against the row's value and write `expected | measured | verdict` per property to the run's design results. Tolerance: 1 px on sizes and spacing; colours compared after normalising to `#rrggbb` and alpha; copy exact.
2. One capture per frame at its width, kept in the run's evidence, read against the frame image for structure: which items are present, and in what order.
3. Element captures at scale 2 (the adapter's high-density capture, or the element's own capture) for each row with a radius per corner or an icon, read against the frame image.

The spec is listed in `verify.mjs checks --e2e`, so it runs at the shipping SHA and its row is stamped; a review fix or a merge from the base reruns it. An adapter that cannot read rendered values on the product's platform is a gap the run names on its sheet and in its report (the Kit retro adds the capability), not a fall back to an image comparison, which reads no values.

Rendering noise is not a difference: anti-aliasing, font rasterisation, and sub-pixel offsets or line heights within the tolerance.

## 4. Differences

Each `feature` row property outside the tolerance, each missing or extra element, and each order difference is one difference, with the row, the expected and measured values and the capture. A `system` element is not compared. A difference between an AC and the design (§1) is a question to the owner, not a defect, until the owner names a side. feature-development numbers each frame's differences in one question on the ship sheet (its `assets/ship.md` Design line, filled at `references/tests.md` §5); ticket-tester writes them as D-rows (`references/layout.md` §4).

## 5. No design source, no user-facing UI

- **A user-facing change with no design source**: one question at the plan, with a recommendation (the design system's tokens, a sibling screen, a known good commit, the owner's words), so the gap is the owner's call. When the owner confirms there is none, the plan sheet says "no design source", the record says `Design source: none`, and the ship sheet and ticket-tester's verdict show it (PASS WITH NOTES at best); the owner decides whether that is acceptable.
- **No user-facing UI** (an API, a job, a library): the record says `User-facing UI: no`, and there is no design bar. The touched flows are still proved, by an API or job-level e2e listed in `verify.mjs checks --e2e` (`shared/ac-verify.md` §1a).

## 6. The record and the gate

`verification/design-parity.md`, written where the spec is (§1, Who) and completed when the parity specs exist:

```markdown
# Design parity: <subject>
Design source: <role>: <where>        (or `Design source: none`; or the line `User-facing UI: no`)

| Screen | State or breakpoint | Parity spec | Note |
|---|---|---|---|
| Cart | default @ 1440 | e2e/cart.parity.spec.ts | |
| Cart | empty @ 390 | e2e/cart.parity.spec.ts | |
| Cart | error @ 390 | not covered | the frame's error banner is a third-party widget the runner cannot reach |
```

`checks.mjs design <run>` reads it: each row maps to a parity spec that `verify.mjs` stamped green at the shipping SHA, or is "not covered" with its reason; `Design source: none` needs "no design source" on a sheet; an image source is reported as unmeasurable. Each problem names the row and how to proceed (run the spec through `verify.mjs checks --e2e` at the shipping HEAD, or say why the state is not covered).

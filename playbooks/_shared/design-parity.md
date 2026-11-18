# Design parity: build and measure against the design's values

Read when: a ticket links a design frame and a phase reads, builds or compares it (feature-development Map, Build and Tests; ticket-tester steps 11 and 20). Why (plan 061): on a feature run the executors, which have no design connector, compared captures with frame images by eye; three loops of layout fixes followed, and the owner still found an icon colour, an inner corner radius and a subtitle size by hand. One read of the design context of the two nodes involved settled all of them at once.

## 1. The design spec

- **Who.** The subagent that holds the `design` binding reads the design, once: the Map in feature-development, the design reference step in ticket-tester. The main thread never opens the design context or the spec; executors read only the spec and the frame image, and an executor never reads the design tool.
- **How.** List the frame's node ids first (a metadata call), then call `get_design_context` (or the connector's equivalent) once per node that the change adds or changes, never on the whole frame: a whole frame's context is large. Add its variables when the connector gives them, and map each to the project's token when one exists.
- **Rows.** Only for the elements the change adds or changes, and for each state the frame draws (selected, error, empty, disabled). One row per element and state: `S-<n> | screen / state | node | element (selector hint) | property: value; ... | scope`. The properties a row gives when the design defines them:
  - copy, exactly;
  - type: font size, weight, line height, colour;
  - box: width, height, padding, gap, background, border colour and width;
  - radius per corner (a segmented control's or a grouped input's inner corners differ from its outer ones);
  - icon: its name, colour and size, and the exported asset when the connector gives one;
  - layout: what sits in one row, what wraps.
- **Scope.** `feature` for an element this change owns; `system` for a component the whole app shares (a drawer header, a table row) when the plan leaves it to the design system. A `system` element is one line with no properties, and is never measured.
- **The criteria against the frame.** When the frame differs from an AC (its copy, or any property an AC names), the row gives both. The owner's words decide: a request such as "exactly like the design" settles it for the design; when they do not settle it, it is an open question on the plan (or a D-row question in ticket-tester), never a default.
- **No connector, only an export.** No value rows can be written: the comparison is by image (§3 steps 2 and 3), and the sheet that reports it says so, because the values were not measured.
- **Where.** feature-development: item 6 of `work/impact-map.txt`, so Build reads it with the map. ticket-tester: `work/layout/design-spec.md`.
- **The frame image.** The connector's export of each frame at its width, saved where the harness saves it, else the export the owner gives. It serves structure and order only; the values come from the rows.

## 2. Building from it

Build reads the rows of the elements it builds, and uses each value as written: the project's token for it when one exists, else a new token, listed as an extra file for the validation sheet when the plan does not name the token file, never a raw value the project's rules forbid. An icon is the exported one, at the row's size and colour. A row the code cannot meet (a shared component that would change for every screen) is a gap, never a silent approximation.

## 3. Measuring against it

In the e2e run, per screen and state the rows name:
1. Reach the state, then read each `feature` row's element with `getComputedStyle` and its bounding box: every property the row gives, the four corner radii included. Write `expected | measured | verdict` per property to the run's design results. Tolerance: 1 px on sizes and spacing; colours compared after normalising to `#rrggbb` and alpha; copy exact.
2. One capture per frame at its width, kept in the run's evidence, read against the frame image for structure: which items are present, and in what order.
3. Element captures at scale 2 (`deviceScaleFactor: 2`, or the element's own screenshot) for each row with a radius per corner or an icon, read against the frame image, because a downscaled page capture does not show them.

Rendering noise is not a difference: anti-aliasing, font rasterisation, and sub-pixel offsets or line heights within the tolerance.

## 4. Differences

Each `feature` row property outside the tolerance, each missing or extra element, and each order difference is one difference, with the row, the expected and measured values and the capture. A `system` element is not compared. A difference the owner's words settled for the AC (§1) is reported as settled, never as a defect. feature-development numbers each frame's differences in one question on the ship sheet (`references/tests.md` §5); ticket-tester writes them as D-rows (`references/layout.md` §4).

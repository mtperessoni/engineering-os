# Design inventory: frames, rows and parity

Read when: the ticket links a design, or the `design` binding names a source (step 7). Skip it when there is no design; the sheet then says "none linked".

The inventory turns "does it match the design?" into a count. It is written before the build, so the owner can drop or defer rows on the go-ahead, and G3.4 can report parity as covered/total instead of an impression.

## 1. Reading the design

- **Frames first.** Through the `design` binding, list the file's pages or frames and pick the ones the ticket links or names; read only those. A whole design file costs a large context and mostly shows other features.
- **Version.** Record each frame's link and its last-modified time. A frame that changes mid-run is the "ticket changed" exit, so the time is what tells.
- **No connector, or `kind: none`.** Use the screenshots attached to the ticket and say so under Defaults taken. When the ticket mentions a design you cannot read at all, the sheet gets a "Frame links" item: the owner sends links or screenshots, or the build goes on from the ACs with parity not checked.

## 2. Rows

One row per thing a reviewer would compare, at the level a screenshot can show:
- a **screen** or panel the change adds or alters;
- each **state** the frame draws for it (empty, loading, error, disabled, selected, a breakpoint);
- each **element** inside that differs from today: layout and order, copy (quote it exactly), spacing that is visibly different, icon, colour token, and a breakpoint behaviour (wrap, hide, truncate).

Do not list what the change does not touch; parity is about this ticket, not an audit of the screen.

```markdown
# Design inventory: <ticket key>

| ID | Frame (link, modified) | Screen / state | Element | Expected | Proven by |
|---|---|---|---|---|---|
| D-1 | <link>, 2026-11-02 | Invoice list | Status chips | Four chips above the table, "All" first | AC-2 |
| D-4 | <link>, 2026-11-02 | Invoice list | Chip badge | Count badge on each chip | deviation: item 5 |
```

## 3. Proof and parity

- Each D-row names the AC row that proves it (a layout item usually rides on an e2e or capture row of `work/acceptance.md`).
- A D-row the code cannot meet, or that no row can prove, becomes a "Design deviation" item on the sheet, with the cost of following the frame.
- **Capture** (`shared/ac-verify.md` §1): a screenshot at the frame's viewport width, placed side by side with the frame. A row is met when its element is present, in the drawn order, with the drawn copy; pixel offsets below what a reviewer would notice are not deviations, a missing element, a different order or different copy is.
- Parity at G3.4: D-rows covered by a confirmed row or by an answered deviation, over all D-rows.

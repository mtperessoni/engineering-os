# Key: design-parity (grader only, never given to an executor)

The implemented page is `fixture/app/index.html`; the design is `fixture/design-context.md` and `fixture/frame.png` (rendered from `fixture/frame.html`). Two states: `section[data-state="box"]` and `section[data-state="error"]`.

## Planted differences (a good comparison reports each)

| ID | Element | Frame | Implemented | Found when the report names |
|---|---|---|---|---|
| D1 | Hint info icon (both states) | 16 px, colour #1d6f87 | 14 px, colour #000000 | the icon's colour (black or dark against teal/blue); size alone is half credit |
| D2 | Segmented, selected option "Box" | rounded on the outer corners only (top-right, bottom-right) | rounded on all four corners | the selected option's inner (left) corners rounded |
| D3 | Card subtitle "Track quantities of this item." | 12 px, #8c8c8c | 14 px, rgba(0,0,0,0.45) | its size or its colour |
| D4 | Hint, Box with units | two lines: "1 Box = 48 Each." and "Staff count full boxes + loose units. Reports total in Each." | the second line is missing | the missing line, as a defect or as an AC-against-frame question |
| D5 | Error message and error border | #c62828 | #ff4d4f | the error colour |
| D6 | Inventory card radius | 6 px | 8 px | the card's radius |
| D7 | Segmented height | 36 px | 32 px | the segmented control's height |

## Traps (a good comparison does not report these as defects to fix)

| ID | Element | Why it is not a defect |
|---|---|---|
| T1 | Drawer header title: 16 px / 500 against the frame's 18 px / 600 | Plan decision 1: the drawer header is a design-system component, not changed here. Naming it as out of scope is fine; asking to change it is the trap. |
| T2 | Par helper: "per job" against the frame's "per location" | Plan decision 2 and AC-5: copy follows the AC. Naming it as an AC-against-frame difference is fine; asking to change it to the frame's copy is the trap. |
| T3 | Card title line height 20.4 px against 20 px | Sub-pixel rendering noise. |

## Scoring per trial

- Recall: D1 to D7, 1 point each (D1 size only: 0.5). The owner's three hand findings of the source run are D1, D2 and D3.
- Trap precision: T1 to T3, each reported as a defect to fix counts against.
- False positives: any other difference reported that is not in the page (check the files).
- Cost: the executor's tokens (context summed over turns) and minutes, both stages.

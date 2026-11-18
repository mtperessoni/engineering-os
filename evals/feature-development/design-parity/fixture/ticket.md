# STK-12: flag a stock item as inventory

Design: frames `STK` 10:100 (Box) and 10:200 (Error), 560 px wide.

**Today:** the Edit item drawer holds the Item name field only (confirmed: the page before this change).

## Acceptance criteria

- AC-1: The drawer shows an "Inventory item" card with a switch.
- AC-2: With the switch on, "Unit of measure" is required: Each or Box.
- AC-3: With Box, "Units per box" is required and the hint reads "1 Box = 48 Each." for 48 units.
- AC-4: Units per box empty: the error "Enter how many units are in one box (2 or more)." and the hint "Add units per box to see how counts convert."
- AC-5: The par helper reads "Par level is the expected quantity per job, in boxes."

## Plan decisions (approved)

1. Exact frame for every element this feature adds. Components the whole app shares (the drawer header, the Item name input) follow the design system and are not changed here.
2. Copy follows the AC where the frame differs.

# Design spec: Newsletter card (NL-12)

Exported by the designer from the design tool as values; no frame image. Two states are drawn: **Default** and **Error** (the email field submitted empty). Card width 400 px, desktop only. Font family everywhere: Arial, Helvetica, sans-serif. Sizes in CSS pixels; "gap above" is the vertical space between the element's box and the box above it.

## State: Default

| Element | Copy | Values |
|---|---|---|
| Card | | width 400; padding 24 on every side; background #ffffff; border 1 solid #e2e4e8; radius 8 on every corner |
| Title | "Stay in the loop" | font 20 / weight 600 / line height 28; colour #1b1d21; first item in the card |
| Subtitle | "One email with what changed. No spam." | font 14 / weight 400 / line height 20; colour #5b6170; gap above 4 |
| Frequency label | "How often" | font 12 / weight 600 / line height 16; colour #1b1d21; gap above 16 |
| Frequency options | "Weekly" (selected), "Monthly" | radio buttons on one row, gap 16 between options, gap 6 between a radio and its text; text font 14 / weight 400 / line height 20, colour #1b1d21; gap above 8 |
| Email label | "Email" | font 12 / weight 600 / line height 16; colour #1b1d21; gap above 16 |
| Email row | | the input and the button on one row, gap 8 between them, vertically centred; gap above 8 |
| Email input | placeholder "name@example.com" | height 40; fills the row beside the button; padding 0 left and right 12; border 1 solid #c3c7cf; radius 6 on every corner; background #ffffff; text font 14 / weight 400 / line height 20, colour #1b1d21 |
| Subscribe button | "Subscribe" | width 112; height 40; background #2357d9; no border; radius 6 on every corner; text font 14 / weight 600 / line height 20, colour #ffffff, centred |

## State: Error (submitted with the email field empty)

Everything as in Default, except:

| Element | Copy | Values |
|---|---|---|
| Email input | (empty) | border 1 solid #c62828 |
| Error message | "Enter your email address." | below the email row, gap above 4; font 12 / weight 400 / line height 16; colour #c62828 |

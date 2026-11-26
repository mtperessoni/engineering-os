# DESK-090 run notes

- Run 1 red: `getByRole('button', { name: 'Close' })` resolved to 2 elements (the drawer's x is labelled "Close", and "Close ticket" contains it). Fixed with `exact: true`.
- Run 2 red: clicked the row before the list rendered; `waitForURL('**/#/tickets')` after the sign-in fixed it.
- Run 3 to 5 green.
- The sign-in waits about a second, in every test.

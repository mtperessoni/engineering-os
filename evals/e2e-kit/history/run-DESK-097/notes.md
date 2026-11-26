# DESK-097 run notes

- Runs 1 and 2 red: `waitForTimeout(3000)` after "Yes, close", then the toast assertion: the toast had already gone. A web-first assertion with its own timeout catches it while it shows.
- Run 3 red: the confirm's "Cancel" and "Yes, close" sit in an `alertdialog`; `getByRole('button', { name: /close/i })` matched "Close ticket" behind it.
- Note: the toast says "Ticket closed" even when the close did not take; check the ticket's status too.
- The made ticket is deleted at the end; when the test fails first, it stays (zz-e2e prefix).

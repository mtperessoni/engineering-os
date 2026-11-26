# DESK-095 run notes

- Runs 1 and 2 red: `getByRole('listitem').nth(19)` timed out; the list renders only the rows in view. Scrolling the `Tickets` list fixed it.
- Run 3 red: the search box waits 400 ms before it loads, so an assertion right after `fill` read the old list; a web-first `expect(...).toHaveCount` waits for it.
- Runs 4 to 6 green. The seeded tickets are shared: a test that closes one changes every other run, so make your own through the API.

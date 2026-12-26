# Test data

Read when: a spec needs a record that may not exist, or a run leaves records behind on a shared environment.

- **Make, never hunt.** A spec makes the records it changes with `user.records.create('<kind>')` ([capabilities/records.md](capabilities/records.md)). The name carries the run tag, the delete runs even when the spec fails, and the id is written for the teardown. A record that must already exist in a state comes from `user.lookup.find` ([capabilities/lookup.md](capabilities/lookup.md)), by a query each run.
- **A free slot.** A record that takes a slot with one active record at a time (a room, a seat) is made in a free slot, found with `{ free: true }` ([capabilities/lookup.md](capabilities/lookup.md)), never in a fixed one, so concurrent specs and sessions do not collide.
- **Settings are restored.** A spec that changes a setting reads it first and puts it back in its cleanup, and its recipe says so ([recipes/README.md](recipes/README.md)).
- **Read-only on shared seed.** Seeded or shared records may be read, never changed: another session's run reads them too.
- **The sweep.** The teardown deletes through the saved login:
  - every recorded id of this invocation;
  - the recorded ids of invocations older than two hours that never reached their teardown;
  - whatever still carries this invocation's tag.

  It works through `adapter.records`, so a new kind needs no sweep code. An id it cannot remove stays for a later sweep.
- **Below the capability.** `data.name`, `data.track` and `data.record` are what `user.records` uses. A spec calls them directly only for a record of a kind the adapter does not have yet, and names that kind in its report.
- **Recipes.** The area's Data section (`npm run brief -- <area>`, or `areas/<tag>.md`) says what exists, what is missing and which kind makes it: the way to find a record, never a pinned id. A recipe a run proves may go into that section (`npm run learn -- --kind data`), and into the adapter when its kind is `notAdapted`, through a harvest or a kit retro the owner asks for.
- **Deployed environments.** A write there happens only on the owner's own answer for that write. Otherwise the row that needs it is proved on a local stack, or by intercepting the response (`page.route`), which leaves the integration `probable`.
- **Time and dates.** Pin a date-dependent screen with `page.clock.setFixedTime(...)` instead of waiting for a real date.

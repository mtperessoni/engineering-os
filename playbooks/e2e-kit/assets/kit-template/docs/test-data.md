# Test data

Read when: a spec needs a record that may not exist, or a run leaves records behind on a shared environment.

- **Make, never hunt.** A spec makes the records it changes through the API (`api/`), named with `data.name('<what>')` so the name carries the run tag; registers the delete with `data.track(() => …)`, which runs even when the spec fails; and writes the id with `data.record('<kind>', id)`, so the sweep still finds it when the runner is killed before any cleanup runs. Searching an environment for a record that fits took a past run 10 minutes for one row.
- **Read-only on shared seed.** Seeded or shared records may be read, never changed: another session's run reads them too.
- **The sweep.** The teardown deletes, through the saved login, every recorded id of this invocation and of invocations older than two hours that never reached their teardown, and whatever still carries this invocation's tag (`sweep` in `api/client.ts`). Implement `sweep` when the kit makes its first record type: one branch per kind, a 404 counted as removed, every entry it cannot handle returned in `left` so it is kept for a later sweep.
- **Recipes.** `catalog.md`, Test data, says per area what exists, what is missing and which helper makes it. A recipe a run proves (a mutation, a REST call, a seed) goes there at the next harvest, with the helper in `api/`.
- **Deployed environments.** A write there happens only when the run's brief allows it; otherwise the row that needs it is proved on a local stack, or by intercepting the response (`page.route`), which leaves the integration `probable`.
- **Time and dates.** Pin a date-dependent screen with `page.clock.setFixedTime(...)` instead of waiting for a real date.

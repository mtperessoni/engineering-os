# Writing a spec in this kit

Read when: a spec is written in this kit. The kit is the default for an e2e of this project, and how the spec is written, ordered or explored is the author's choice (Core's `playbooks/_shared/browser-testing.md` §3, which also says when to leave the kit); this lists what the kit has and what it refuses.

## What the kit has

- Sign-in, the tenant, the area, the records, the lookups and the recipes' flows are written: `user.records.create('<kind>')`, `user.lookup.find('<kind>', where)`, `user.nav.to('<area>')` ([capabilities/README.md](capabilities/README.md), [recipes/](recipes/README.md)). `npm run brief -- <area>` prints one area's routes, identities, recipes, product map, data rows and traps in one page.
- Page and component objects for a repeated widget ([page-objects.md](page-objects.md)); a second role through `asIdentity('admin')` ([login-and-identities.md](login-and-identities.md)).
- A saved login for the browser tool: `npm run session -- <identity>` prints the code that loads it.
- A capability that throws `CAPABILITY_NOT_ADAPTED`, `AREA_NOT_MAPPED` or `RECORD_KIND_NOT_ADAPTED` names the field the adapter lacks; a direct `goto` or API call in the spec's own folder covers the gap, and the gap is worth naming in the report.

## Limits

- A spec lives in `specs/tickets/<KEY>/<what-it-proves>.spec.ts`; nothing else in the kit changes while a run proves (the kit's `README.md` Rules).
- `E2E_BASE_URL` is the app the spec drives, a local stack or a deployed environment, never production; with none set, the kit's `DEFAULT_TARGET` (`support/env.ts`).
- Records a spec writes carry the run tag and are cleaned up, even on failure (`user.records.create` does it); no hardcoded display name, id or password.
- An identity is in `identities.ts` (from `environment.md`); a spec never registers one. `npm run check` prints an index locator, a registered identity or an unknown one of a ticket spec as a `harvest:` line and still exits 0; it fails only on the kept shelf.
- No fixed-time wait, `networkidle` wait or retry; a red test is reported, never loosened ([red-triage.md](red-triage.md)).
- Two guards against a false green: an absence ("no row", "not listed") is asserted only after the screen has loaded (a positive element of the screen is visible first), and a toast is never the only proof of a write (read the record back).

## Running it

`npm run run -- specs/tickets/<KEY>/<spec files>` runs Playwright hidden, writes the console log as UTF-8 beside the results, removes any typed password from it and from the output, and prints only the failures and the summary. Results and traces go to `E2E_STATE_DIR`, never into the kit. A red that is not the assertion (a selector, a login, a timeout of the harness) goes through [red-triage.md](red-triage.md).

You write the docs-only variant of an e2e kit, for an evaluation the owner approved. Non-interactive.

Source (read-only): the kit at `<eval>/kit` (its README, catalog, docs, recipes, adapter, capabilities, pages, api, identities, support, specs).
Write: `<eval>/docs-only/`, Markdown only, no code files.

The question the eval asks: does a run need the kit's helper code, or do the same facts as docs, split by context and read on demand, serve as well? So carry every fact the helpers hold into the docs, and nothing more:
- `README.md`: a router, one line per doc with its "Read when".
- `sign-in.md`: how to sign in each identity (the form's fields and button, or the API call), how to save and reuse a login as a Playwright storage state under `E2E_STATE_DIR` (one per identity, reused while valid), the session probe, and the identities by env-var name (never their values).
- `sites.md`: the site switcher, how the page shows the current site, the `X-Desk-Site` header.
- one `areas/<area>.md` per catalog area: its route, the `ready` locator, the screen's locators the page objects use (role, label, text), and its traps.
- `data.md`: how to make, find and remove each record kind through the API, with method, path, headers and body; the tag the kit uses to find its own records.
- `recipes/<action>.md`: one per kit recipe, same shape, but each step written as the Playwright locators and actions or API calls the helper performs, not a helper name.
- `traps.md`: the catalog's traps and the capability docs' traps that apply to this app.
Keep each doc short facts with locators, as the kit's docs are; aim at the same total size as the kit's docs. Never read `C:/Projects/engineering-os/evals/e2e-kit/_grader/`, `evals/e2e-kit/cases/` or `evals/e2e-kit/RESULTS.md`.

Return at most 10 lines: the files written with their sizes, and as last line exactly `report: done`.

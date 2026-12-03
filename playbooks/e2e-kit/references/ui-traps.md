# Traps past runs paid for

Read when: `build` or `harvest` writes a kit's Locator traps, or a run's red is not the assertion and the catalog has no line for it. Each trap cost an audited run time (plan 067's audit of 815 runner invocations, and the 37 traps one project's 249 run specs recorded).

Each trap has one home. A trap of a capability lives in that capability's doc, which every kit carries, and this file keeps the rest. Neither is copied into a catalog. The catalog's Locator traps keep only the traps specific to the project: this project's locator for a widget trap below, or a trap no generic doc names.

Contents: 1 Environment · 2 Login, session and tenant · 3 UI library widgets · 4 Waits and network · 5 Data and time · 6 Harness

## 1. Environment

- **A deployed build not yet serving the merge.** "Merged" is not "deployed": compare the served bundle (a `last-modified` header, a string only the change adds) before a run on a deployed environment. The readiness probe checks it.
- **A held port.** A local server another session started answers on the port, serving another tree. Name the holder's PID or take a free port; never stop another session's server.
- **A monorepo tool serving the wrong tree.** A dev server started from a worktree serves the main checkout when the tool's workspace-root variable or daemon points there; set them per tree (the map names them).
- **A shared `node_modules`** (a junction or link to one install): removing a worktree with force empties it for every tree; reinstalling it under another session's run breaks that run. Check `npm ls --depth=0` before a run; never reinstall a shared one.
- **A detached dev server that exits silently.** Check its PID right before the runner starts, not only when it was launched.
- **Shared containers** (a cache, a database): start one that is down and wait for it to answer (a cache may answer 500 for about 30 s after its engine starts); never stop or restart it.
- **Realtime only on a deployed environment.** A local back end may emit no subscriptions or socket events; a realtime criterion is proved on the environment that has them.

## 2. Login, session and tenant

These traps live in the capability docs of the template:
- [docs/capabilities/sign-in.md](../assets/kit-template/docs/capabilities/sign-in.md): a reload after sign-in, a token in sessionStorage or inside a stored JSON response, the port bound to the identity provider;
- [docs/capabilities/tenant.md](../assets/kit-template/docs/capabilities/tenant.md): a tenant kept in sessionStorage, a picker's search, a tenant header, a tenant missing from the picker.

## 3. UI library widgets

- **Virtualized lists and tables**: only the rows in view exist in the DOM. Narrow the list (search, filter) first; scroll the container otherwise (`VirtualList` in `pages/components.ts`); never `nth()`. Lists that switch to virtual rendering past a size (for example 10 items) pass with small data and fail with real data.
- **Select options in a portal** at the end of the page, often virtualized too: look the option up on the page; scroll its list holder when it is not rendered. Some libraries keep hidden `role=option` copies for accessibility while the visible item carries a `title`: target the visible one.
- **A select whose only `role=option` elements are an offscreen accessibility copy** (Ant Design's rc-select renders a few hidden options for screen readers, and the visible items have no role): `getByRole('option')` finds the copy, a click on it times out or picks the wrong row, and the count of options is wrong. Set `Select.options` (`pages/components.ts`) once to the visible items' locator in `support/page-prep.ts`, and read the count from the list's `aria-setsize`. Field kit eval, 2026-12-02: 3 reds in 2 tickets, both arms.
- **A select whose search filters on the value, not the label** (ids as values): click the option, never type its label.
- **Pagers** that show only the neighbouring pages and hide the size changer on narrow screens: go to a page by the URL or the next button, not by a page number that may not be shown.
- **A name that prefixes another** ("Close" and "Close ticket", "Delete" and "Delete all"): scope to the dialog or row, or `exact: true`.
- **Stacked drawers or sheets on a mobile viewport** intercept clicks meant for the one below: act inside the top one; `dispatchEvent('click')` only for a control a test cannot otherwise reach.
- **Third-party iframes** (an embedded report, a payment field): act through `frameLocator`, or the app's own message to the frame.

## 4. Waits and network

An absence asserted on a page that has not loaded its data lives in [navigate.md](../assets/kit-template/docs/capabilities/navigate.md); a GraphQL client's error policy that turns a partial error into an empty list lives in [api.md](../assets/kit-template/docs/capabilities/api.md).

- **`isVisible({ timeout })` does not wait**: use `waitFor` or a web-first assertion.
- **A debounced search** loads 300 to 500 ms after typing: assert the result with a web-first assertion, never read right after `fill`.
- **A toast** shows for 2 to 5 s and may show even when the write failed: assert it at once, and read the record back.
- **A service worker hides requests** from `page.route` and `page.on('request')`: `E2E_BLOCK_SERVICE_WORKERS=1` (the config's `serviceWorkers: 'block'`).
- **A feature flag absent on an environment** reads like a missing deploy: probe the flag through the app's flag client before blaming the build.
- **A network wait** (`waitForResponse`, an event) always passes its own timeout, at most 30 s.

## 5. Data and time

The data traps live in the capability docs of the template:
- [docs/capabilities/records.md](../assets/kit-template/docs/capabilities/records.md): shared seed, cleanup a killed run never reached, nested ids in a client cache, writes on a deployed environment;
- [docs/capabilities/lookup.md](../assets/kit-template/docs/capabilities/lookup.md): a pinned id on regenerated data, a status predicate, hunting by hand.

- **Time**: pin the clock (`page.clock.setFixedTime`) and the time zone (`E2E_TIMEZONE`) to the property's or tenant's, not the machine's.

## 6. Harness

- **A throwaway spec to learn a screen, at the default 3-minute timeout,** burned whole budgets: a screen is explored live in the browser tool instead (`shared/browser-testing.md`), and the kit config bounds every action and navigation.
- **The line reporter** gives no per-test status and the HTML reporter starts a blocking server: the kit reports `list` and `json`.
- **A password in the output.** After a failed sign-in, `error-context.md` snapshots the form with the typed password, and the trace records the `fill`. The kit's scrub reporter redacts the text files and removes the trace of a test that signed in, and the setup records no trace: never copy an output folder that bypassed it (field kit, 2026-12-02).
- **A console log in UTF-16.** PowerShell's `>` writes UTF-16 on Windows PowerShell 5.1, so a later `grep` finds nothing: run through `npm run run`, which writes UTF-8.
- **A dev-server overlay iframe** swallows clicks on a local stack: hidden by `support/page-prep.ts`.
- **A cookie or consent banner** covers footer buttons at common viewports: preset its consent flag (`LOCAL_STORAGE_PRESETS`) or decline it once in the login.
- **A stale PID file** led a run to stop another process: stop only the PID the run itself recorded when it started the process.
- **Headed first runs** open windows on the owner's screen: every run is headless ([R-OPS-03]).

# Traps past runs paid for

Read when: `build` or `harvest` writes a kit's Locator traps, or a run's red is not the assertion and the catalog has no line for it. Each trap cost an audited run time (plan 067's audit of 815 runner invocations, and the 37 traps one project's 249 run specs recorded). At `build`, each trap that applies to the project (its UI library, its stack, its environments) is copied into the catalog with the project's own locator; one that does not apply is left out.

Contents: 1 Environment · 2 Login and session · 3 UI library widgets · 4 Waits and network · 5 Data · 6 Harness

## 1. Environment

- **A deployed build not yet serving the merge.** "Merged" is not "deployed": compare the served bundle (a `last-modified` header, a string only the change adds) before a run on a deployed environment. The readiness probe checks it.
- **A held port.** A local server another session started answers on the port, serving another tree. Name the holder's PID or take a free port; never stop another session's server.
- **A port bound to the identity provider.** The provider's allowed origins name one port; a front end on another port fails sign-in with a CORS or redirect error, never a clear message. The map names the port.
- **A monorepo tool serving the wrong tree.** A dev server started from a worktree serves the main checkout when the tool's workspace-root variable or daemon points there; set them per tree (the map names them).
- **A shared `node_modules`** (a junction or link to one install): removing a worktree with force empties it for every tree; reinstalling it under another session's run breaks that run. Check `npm ls --depth=0` before a run; never reinstall a shared one.
- **A detached dev server that exits silently.** Check its PID right before the runner starts, not only when it was launched.
- **Shared containers** (a cache, a database): start one that is down and wait for it to answer (a cache may answer 500 for about 30 s after its engine starts); never stop or restart it.
- **Realtime only on a deployed environment.** A local back end may emit no subscriptions or socket events; a realtime criterion is proved on the environment that has them.

## 2. Login and session

- **A selected tenant kept in sessionStorage.** `storageState` saves cookies and localStorage only; the kit saves the keys `E2E_SESSION_KEYS` names beside the login (`support/page-prep.ts`).
- **A token inside a stored JSON response** (a mobile wrapper's storage key, an OAuth token response): `authHeaders` reads `access_token` from it; `E2E_TOKEN_KEY` names the key.
- **A back end that needs a tenant header** besides the token: `apiHeaders` per identity in `identities.ts`.
- **A reload after sign-in** recreates a socket or a client cache some screens depend on: reach the screen through the app's navigation after the first `goto`.
- **A property or tenant picker** whose search matches its own "results for" heading first: search a short, unique part of the name, then click the listed item.

## 3. UI library widgets

- **Virtualized lists and tables**: only the rows in view exist in the DOM. Narrow the list (search, filter) first; scroll the container otherwise (`VirtualList` in `pages/components.ts`); never `nth()`. Lists that switch to virtual rendering past a size (for example 10 items) pass with small data and fail with real data.
- **Select options in a portal** at the end of the page, often virtualized too: look the option up on the page; scroll its list holder when it is not rendered. Some libraries keep hidden `role=option` copies for accessibility while the visible item carries a `title`: target the visible one.
- **A select whose search filters on the value, not the label** (ids as values): click the option, never type its label.
- **Pagers** that show only the neighbouring pages and hide the size changer on narrow screens: go to a page by the URL or the next button, not by a page number that may not be shown.
- **A name that prefixes another** ("Close" and "Close ticket", "Delete" and "Delete all"): scope to the dialog or row, or `exact: true`.
- **Stacked drawers or sheets on a mobile viewport** intercept clicks meant for the one below: act inside the top one; `dispatchEvent('click')` only for a control a test cannot otherwise reach.
- **Third-party iframes** (an embedded report, a payment field): act through `frameLocator`, or the app's own message to the frame.

## 4. Waits and network

- **`isVisible({ timeout })` does not wait**: use `waitFor` or a web-first assertion.
- **A debounced search** loads 300 to 500 ms after typing: assert the result with a web-first assertion, never read right after `fill`.
- **A toast** shows for 2 to 5 s and may show even when the write failed: assert it at once, and read the record back.
- **An absence asserted before the page booted** passes at the base too: wait for what loads with the data, then assert the absence.
- **A service worker hides requests** from `page.route` and `page.on('request')`: `E2E_BLOCK_SERVICE_WORKERS=1` (the config's `serviceWorkers: 'block'`).
- **A GraphQL client's error policy** can turn a partial error into an empty list ("no items"): read the response in the trace before calling a spec flaky.
- **A feature flag absent on an environment** reads like a missing deploy: probe the flag through the app's flag client before blaming the build.
- **A network wait** (`waitForResponse`, an event) always passes its own timeout, at most 30 s.

## 5. Data

- **Data an environment regenerates** (daily, per deploy): find records by a query each run, never by a pinned id.
- **Shared seed** is read, never changed; a spec makes and deletes its own records (`data.name`, `data.track`, `data.record`).
- **Cleanup in a `finally`** never runs when the runner is killed at a timeout: `data.record` writes each id, and the next teardown sweeps it.
- **A status predicate**: a cancelled record may also carry a completion date; check the status field, not a date.
- **A client cache keyed by id** merges two records that share a nested id; cloned test data needs distinct nested ids.
- **Time**: pin the clock (`page.clock.setFixedTime`) and the time zone (`E2E_TIMEZONE`) to the property's or tenant's, not the machine's.

## 6. Harness

- **A discovery spec at the default 3-minute timeout** burned whole budgets: a discovery spec gets 90 s, and an area the catalog maps needs none.
- **The line reporter** gives no per-test status and the HTML reporter starts a blocking server: the kit reports `list` and `json`.
- **A dev-server overlay iframe** swallows clicks on a local stack: hidden by `support/page-prep.ts`.
- **A cookie or consent banner** covers footer buttons at common viewports: preset its consent flag (`LOCAL_STORAGE_PRESETS`) or decline it once in the login.
- **A stale PID file** led a run to stop another process: stop only the PID the run itself recorded when it started the process.
- **Headed first runs** open windows on the owner's screen: every run is headless ([R-OPS-03]).

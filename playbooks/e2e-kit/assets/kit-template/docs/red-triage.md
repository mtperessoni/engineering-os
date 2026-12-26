# A red that is not the assertion

Read when: a spec fails and the failure is not obviously the criterion's own assertion.

How you debug is yours. What each error usually is in this kit:

| What the error says | Class | First move |
|---|---|---|
| `login rejected for <VAR>`, a 401 or 403 right after the setup | login | [login-and-identities.md](login-and-identities.md); a rejected credential is the owner's blocker |
| strict mode violation, a locator resolved to 2 or more elements | selector | scope it (a dialog, a row) or `exact: true`; check the area's traps (`npm run brief -- <area>`) |
| a locator not found while the screen shows it | selector | a virtualized list, a portal or a hover; the component in `pages/components.ts` |
| an assertion that waited out its timeout on the right element | assertion | the criterion: a finding at head, the expected red at the base |
| a record not found, a duplicate name | data | [test-data.md](test-data.md): make it, never hunt |
| connection refused, a 5xx, a blank page, an old build's text | environment | is the target up (`npm run stack -- status`), and does it serve the build under test? The probe only sees an answer below 500, never the build |
| `page.waitForResponse: Timeout` | wait | a network wait needs its own timeout (at most 30 s); a service worker may hide the request (`E2E_BLOCK_SERVICE_WORKERS=1`) |

- **Known traps** (optional): the area's Traps (`npm run brief -- <area>`, or `areas/<tag>.md` and `areas/all.md`), where a `lead` is a claim to check, not a cause; the Traps of the capability that threw ([docs/capabilities](capabilities/README.md)); for a widget or a wait, the generic traps in Core's `playbooks/e2e-kit/references/ui-traps.md` §3 and §4; then the project's map. Most reds a kit run meets were met before.
- **Read the failure, not a video**: the runner's line from `evidence.json` (test, first error line, its `error-context.md`), then the page snapshot in the test's `error-context.md` under the output folder (`E2E_OUT` or `<E2E_STATE_DIR>/out/<run>/test-results/`), then the trace zip's actions as text (`npx playwright trace actions <zip>`, then `action <n>`). A test that signed in has no trace, because the scrub reporter removes it with the typed password; its `error-context.md` (redacted) is the evidence. Never open the trace viewer or a headed browser: both open a window.
- **Rerun only the failure**, in a new invocation with its own output folder (the default), by file and line: `npm run run -- specs/tickets/<KEY>/<file>.spec.ts:<line>`. Never point `E2E_OUT` at the failed invocation's folder: Playwright empties it at start, and the trace and `error-context.md` the run cites would be gone.
- **A new trap** may go in the report, one line (screen, symptom, locator or wait that works); a harvest or a kit retro, when the owner asks for one, writes it to the area's file.

# Writing a spec

Read when: a run writes a spec for a ticket in this kit (a reproduction, an acceptance criterion, a tester's row).

## Before writing

1. Read `catalog.md`: the area's row (its page objects and regression specs), Test data, and the Locator traps for the screens the ticket touches. An existing regression spec of the area is the closest example; copy its shape, not its assertions.
2. Know the target: `E2E_BASE_URL` is the app the spec drives (a local stack or a deployed environment); the run's brief names it. The base build, for the red run, is another URL.
3. Record the kit's commit: `git -C <kit> rev-parse --short HEAD`.

## The spec

- Folder and name: `specs/tickets/<KEY>/<what-it-proves>.spec.ts`. Nothing else in the kit changes during a run; a missing helper is written in that folder and named in the report, so the next harvest moves it into `pages/` or `api/`.
- Shape:

```ts
import { test, expect } from '../../../fixtures';

test('<KEY> AC-1: <the criterion in the user\'s words>', { tag: ['@<area>'] }, async ({ page, app, api, data }) => {
  // 1. Data through the API, named with the run tag, cleaned up even when the spec fails.
  const title = data.name('ticket');
  // const made = await createX(api, title); data.record('x', made.id); data.track(() => deleteX(api, made.id));
  // 2. The screen, through the app's navigation or a direct route.
  await page.goto('/<route>');
  // 3. The user's action, through page and component objects.
  // 4. One web-first assertion per expected result, on what the user sees; read the record back for a write.
  await expect(page.getByRole('heading', { name: '<…>' })).toBeVisible();
});
```

- One test per criterion, each able to run alone and in any order. A second role: `const admin = await asIdentity('admin')` ([login-and-identities.md](login-and-identities.md)).
- Locators by role, then label, then text, then test id; never generated class names or an index. A widget the app repeats (tabs, a confirm, a toast, a pager, a select, a table, a virtualized list) goes through `pages/components.ts` ([page-objects.md](page-objects.md)).
- An absence is asserted only after the screen has loaded what would show it: wait for the element that appears with the data, then `toHaveCount(0)`. An absence checked before the page boots passes at the base too.
- A toast or a success message is never the only proof of a write: also read the record back (the list, its tab, or the API).

## Running it

```powershell
$env:E2E_BASE_URL = '<head url>'
npx playwright test specs/tickets/<KEY> --repeat-each 3     # N of N in one invocation: one login, one browser start
$env:E2E_BASE_URL = '<base url>'
npx playwright test specs/tickets/<KEY>                     # must fail on a criterion's assertion
```

The base red must be the assertion, not a selector, a login or a timeout of the harness; a red that is not the assertion goes through [red-triage.md](red-triage.md). Results and traces go to `E2E_STATE_DIR`, never into the kit. Under PowerShell 5.1, redirect the runner's output to a file (`*> out.txt`) and read the exit code: Node's colour warning on stderr shows as a NativeCommandError even on a pass.

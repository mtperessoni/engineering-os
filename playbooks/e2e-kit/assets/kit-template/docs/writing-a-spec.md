# Writing a spec

Read when: a run writes a spec for a ticket in this kit (a reproduction, an acceptance criterion, a tester's row).

## Before writing

1. Load what the spec needs, when it needs it: the action's recipe in [recipes/](recipes/README.md), the docs of the capabilities the spec will use ([capabilities/README.md](capabilities/README.md)), the area's traps (`areas/<tag>.md`), an existing regression spec of the area for its shape (not its assertions). `npm run brief -- <area>` is a shortcut that prints one area's routes, identities, recipes, product map, data rows and traps in one page.
2. Sign-in, the tenant, the area, the records, the lookups and every recipe's flow are already written; a spec calls them and writes none of them again. The area's product map (rules, flows, roles) answers what the screen should do; the app's source answers what none of these does, and a fact found there is named in the report for the Kit retro.
3. No recipe gives the steps and their locators: explore the screen live in the browser tool, signed in through `npm run session -- <identity>` (it prints the login code the tool runs), and write the spec from the code the tool printed (Core's `playbooks/_shared/browser-testing.md`). Never a throwaway spec to learn a screen.
4. Know the target: `E2E_BASE_URL` is the app the spec drives (a local stack or a deployed environment); the run's brief names it. The base build, for the red run, is another URL.
5. Record the kit's commit: `git -C <kit> rev-parse --short HEAD`.

## The spec

- Folder and name: `specs/tickets/<KEY>/<what-it-proves>.spec.ts`. Nothing else in the kit changes while the run proves. A missing helper is written in that folder and named in the report, and the run's Kit retro moves it into `pages/` or `api/` at Finish.
- Shape:

```ts
import { test, expect } from '../../../fixtures';

test('<KEY> AC-1: <the criterion in the user\'s words>', { tag: ['@<area>'] }, async ({ user, app }) => {
  // 1. Data: a record of the spec's own (tagged, cleaned up even when the spec fails), or one that already exists.
  const made = await user.records.create('<kind>', { /* the fields the criterion needs */ });
  // const seeded = await user.lookup.find('<kind>', { status: '<state>' });
  // 2. The screen: by its route or menu, waiting until the area loaded its data.
  await user.nav.to('<area>');
  // 3. The user's action, through page and component objects.
  // 4. One web-first assertion per expected result, on what the user sees; read the record back for a write.
  await expect(app.table.row(made.name)).toBeVisible();
  // expect((await user.records.read('<kind>', made.id)).status).toBe('<after>');
});
```

A capability that throws `CAPABILITY_NOT_ADAPTED`, `AREA_NOT_MAPPED` or `RECORD_KIND_NOT_ADAPTED` names the field the adapter lacks. The run writes what it needs in its ticket folder (a direct `goto`, an API call) and names the gap in its report, for its Kit retro at Finish.

- One test per criterion, each able to run alone and in any order. A second role: `const admin = await asIdentity('admin')`, with its own `admin.user` ([login-and-identities.md](login-and-identities.md)).
- Locators by role, then label, then text, then test id; never generated class names or an index. A widget the app repeats (tabs, a confirm, a toast, a pager, a select, a table, a virtualized list) goes through `pages/components.ts` ([page-objects.md](page-objects.md)).
- An absence is asserted only after the screen has loaded what would show it: wait for the element that appears with the data, then `toHaveCount(0)`. An absence checked before the page boots passes at the base too.
- A toast or a success message is never the only proof of a write, nor the point a spec waits on: wait on and assert the read-back (the list, its tab, or the API).
- The criterion's id (`AC-1`) goes only on the assertion that proves that criterion; a check of something incidental (a layout, a label the ticket did not change) carries no criterion id.
- No hardcoded display name, id or password: names come from the identity or the record the spec made, data from `user.lookup.find`.
- An identity a spec needs is in `identities.ts` (from `environment.md`); a spec never registers one itself, since the setup and the next run would not see it. `npm run check` refuses an index locator, a registered identity and an unknown one.

## Running it

```powershell
$env:E2E_BASE_URL = '<head url>'                             # omitted: the kit's DEFAULT_TARGET (support/env.ts)
npm run run -- specs/tickets/<KEY>/<spec files> --repeat-each 3   # only for a result intermittent at the base: N of N in one invocation, by file; a deterministic one runs once (a folder may hold a superseded spec beside its .r<N>)
$env:E2E_BASE_URL = '<base url>'
npm run run -- specs/tickets/<KEY>/<spec files>              # must fail on a criterion's assertion
```

`npm run run` runs Playwright hidden, writes the console log as UTF-8 beside the results, removes any typed password from it and from the output, and prints only the failures and the summary. The base red must be the assertion, not a selector, a login or a timeout of the harness; a red that is not the assertion goes through [red-triage.md](red-triage.md). Results and traces go to `E2E_STATE_DIR`, never into the kit.

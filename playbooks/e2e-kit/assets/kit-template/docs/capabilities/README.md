# Capabilities

Read when: a spec needs a user action the kit already knows (sign in, a tenant, an area, a record, a lookup, an API call), or a capability throws `CAPABILITY_NOT_ADAPTED`. Read this index, then only the docs of the capabilities the spec uses.

A spec reaches them through the `user` fixture: `test('…', async ({ user }) => { … })`. Each capability is generic. This project's details are in `adapter/index.ts`, and `npm run check` prints which sections are adapted. One not adapted fails at first use with `CAPABILITY_NOT_ADAPTED: <capability>.<field>`, naming the field and this folder's doc. While it proves, a run never edits `capabilities/` or `adapter/`: a gap goes in its report. At its Finish, the run's Kit retro fills a `notAdapted` section the run proved, and a harvest does the rest. `capabilities/` changes only in Core.

| Capability | What it does | Read when |
|---|---|---|
| [sign-in](sign-in.md) | signs an identity in once, probes a saved session | a login fails, or the app's sign-in changed |
| [tenant](tenant.md) | the property, org or account a page works in; choosing and proving it | a spec needs a tenant other than the identity's home, or `TENANT_NOT_REACHED` |
| [navigate](navigate.md) | `user.nav.to('<area>')`, by route or menu, waiting until the area loaded | every spec that opens a screen; `AREA_NOT_MAPPED` |
| [records](records.md) | `user.records.create('<kind>')`: a tagged record, cleaned up even when the spec fails | a spec changes or needs its own record |
| [lookup](lookup.md) | `user.lookup.find('<kind>', where)`: a record that already exists in a state | a spec reads seeded or shared data; `DATA_MISSING` |
| [api](api.md) | `user.api.gql(...)`, `user.api.raw`: the API as the spec's identity | data or a check through the API, or a back-end spec with no browser (`@api`) |

A second identity has its own: `const { user: admin } = await asIdentity('admin')`.

## Outside a spec

Read when: exploring in the browser tool needs a record of its own, one already in a state, or an area's route, before any spec exists.

A helper runs from a short script beside the run's spec, `specs/tickets/<KEY>/<what>.data.ts` (only `*.spec.ts` files run as tests), with the identity's saved login (`npm run session -- <identity>` renews it), from the kit folder: `npx --no tsx specs/tickets/<KEY>/<what>.data.ts`. Give it the same `E2E_RUN` and `E2E_BASE_URL` you pass to `npm run run`, so it finds the saved login and its record carries the run's tag, and the run's sweep removes it. `--no` keeps npx from downloading an unpinned tsx: a kit built before tsx was pinned gets it at its next `/e2e-kit` harvest. The script prints ids and names only, never a header, token or cookie; a failed API call's message lists every request header, so print only its first line. An area's route and ready locator are in `adapter/index.ts`, read directly; lookup works like records (`lookupFor(api, records).find(...)`).

```ts
import fs from 'node:fs';
import path from 'node:path';
import { request } from '@playwright/test';
import { authHeaders } from '../../../api/client';
import { recordsFor } from '../../../capabilities/records';
import { apiHeadersOf } from '../../../capabilities/tenant';
import { DEFAULT_IDENTITY, identity } from '../../../identities';
import { API_URL, RUN, RUN_TAG, madeFile, statePath } from '../../../support/env';

async function main() {
  const who = DEFAULT_IDENTITY; // or another identity of identities.ts
  const state = statePath(who);
  // The identity's own headers (tenant, shard), as the fixture's apiAs sends them.
  const api = await request.newContext({ baseURL: API_URL, extraHTTPHeaders: authHeaders(state, apiHeadersOf(identity(who))), storageState: state });
  let n = 0;
  const records = recordsFor(api, {
    name: (what) => `${RUN_TAG}-${what}-x${++n}`,
    track: () => {}, // no fixture teardown out here: the run's sweep removes what the made file lists
    // The made file's line, in the format of the fixture's registry (fixtures/index.ts).
    record: (kind, id) => {
      fs.mkdirSync(path.dirname(madeFile()), { recursive: true });
      fs.appendFileSync(madeFile(), JSON.stringify({ kind, id: String(id), run: RUN, identity: who }) + '\n');
    },
  });
  const made = await records.create('<kind>');
  console.log(`<kind> ${made.id} ${made.name}`); // ids and names only: never a header, token or cookie
  await api.dispose();
}
// First line only: the rest of a Playwright API error is a call log with the request's headers.
main().catch((e) => { console.error(String(e instanceof Error ? e.message : e).split('\n')[0]); process.exit(1); });
```

The spec later makes its own data through the `user` fixture; it never relies on what exploring made (`playbooks/_shared/browser-testing.md` §3 in Core).

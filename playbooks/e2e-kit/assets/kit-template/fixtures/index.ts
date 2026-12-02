// The one import of every spec: `import { test, expect } from '../../fixtures'`. Fixtures set up and tear down beside
// each other around `use()` and run only when a spec asks for them; join more fixture files here with mergeTests.
import fs from 'node:fs';
import path from 'node:path';
import { test as base, expect, type APIRequestContext, type Page, type TestInfo } from '@playwright/test';
import { App } from '../pages/app';
import { apiAs } from '../api/client';
import { userFor, type User } from '../capabilities';
import { apiHeadersOf } from '../capabilities/tenant';
import { ensureState } from '../support/session';
import { prepareContext } from '../support/page-prep';
import { closers } from '../support/closers';
import { BASE_URL, RUN, RUN_TAG, madeFile, statePath } from '../support/env';
import { DEFAULT_IDENTITY, identity } from '../identities';

type Cleanup = () => Promise<unknown>;

type Data = { name: (what: string) => string; track: (cleanup: Cleanup) => void; record: (kind: string, id: string | number) => void };

/** A data registry of one identity and the flush that runs its cleanups, newest first, even when the spec failed. Each
 * recorded id carries the identity that made it, so the sweep removes it with that login and in its home tenant. */
function registry(info: TestInfo, who: string): { data: Data; flush: () => Promise<void> } {
  const cleanups = closers();
  let n = 0;
  return {
    data: {
      name: (what) => `${RUN_TAG}-${what}-w${info.workerIndex}-${info.repeatEachIndex}-${++n}`,
      track: (cleanup) => cleanups.add(cleanup),
      record: (kind, id) => {
        fs.mkdirSync(path.dirname(madeFile()), { recursive: true });
        fs.appendFileSync(madeFile(), JSON.stringify({ kind, id: String(id), run: RUN, identity: who }) + '\n');
      },
    },
    flush: () => cleanups.run('cleanup failed'),
  };
}

type Fixtures = {
  /** The capabilities on the default identity's page: `user.nav.to('area')`, `user.records.create('kind')`,
   * `user.lookup.find(...)`, `user.tenant.choose(...)`, `user.api.gql(...)`. Index: docs/capabilities/README.md. */
  user: User;
  /** Page objects on the default identity's page. */
  app: App;
  /** The API as the default identity, from its saved login: no second sign-in. */
  api: APIRequestContext;
  /** A page signed in as another identity, signing in once if its saved login is stale, with its own `user`. */
  asIdentity: (name: string) => Promise<{ page: Page; app: App; api: APIRequestContext; user: User }>;
  /** Records the spec creates: a unique tagged name; a cleanup that runs even when the spec fails; and `record`, which
   * also writes the record's id where the teardown's sweep finds it when a dead run never reached its cleanup. */
  data: Data;
};

export const test = base.extend<Fixtures>({
  // Every context of the default identity is prepared before the app loads (support/page-prep.ts).
  context: async ({ context }, use) => {
    await prepareContext(context, statePath(DEFAULT_IDENTITY));
    await use(context);
  },
  user: async ({ page, api, data }, use) => {
    await use(userFor(page, api, data));
  },
  app: async ({ page }, use) => {
    await use(new App(page));
  },
  api: async ({ playwright }, use) => {
    const api = await apiAs(playwright, statePath(DEFAULT_IDENTITY), apiHeadersOf(identity(DEFAULT_IDENTITY)));
    await use(api);
    await api.dispose();
  },
  asIdentity: async ({ browser, playwright }, use, info) => {
    // Per identity, newest first: its records are cleaned up, then its API disposed, then its context closed. Each closer
    // is added right after what it closes is opened, so a step that throws later leaks nothing.
    const teardown = closers();
    await use(async (name) => {
      // Annotated before the sign-in, so one that throws still marks the test as having typed a password and the
      // scrub reporter drops its trace (`support/scrub.mjs`).
      const login = { type: `login:${name}`, description: 'signing in' };
      info.annotations.push(login);
      const { file, reused } = await ensureState(browser, name);
      login.description = reused ? 'reused' : 'signed in';
      const context = await browser.newContext({ baseURL: BASE_URL, storageState: file });
      teardown.add(() => context.close());
      await prepareContext(context, file);
      const api = await apiAs(playwright, file, apiHeadersOf(identity(name)));
      teardown.add(() => api.dispose());
      const own = registry(info, name);
      teardown.add(own.flush);
      const page = await context.newPage();
      return { page, app: new App(page), api, user: userFor(page, api, own.data) };
    });
    // One failing close never skips the cleanups of the identities opened before it.
    await teardown.run('asIdentity teardown');
  },
  // Depends on `api`, so its cleanups run before the API they call is disposed.
  data: async ({ api: _api }, use, info) => {
    const own = registry(info, DEFAULT_IDENTITY);
    await use(own.data);
    await own.flush();
  },
});

export { expect };

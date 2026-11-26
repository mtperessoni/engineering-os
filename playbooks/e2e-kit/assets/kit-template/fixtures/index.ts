// The one import of every spec: `import { test, expect } from '../../fixtures'`. Fixtures set up and tear down beside
// each other around `use()` and run only when a spec asks for them; join more fixture files here with mergeTests.
import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test';
import { App } from '../pages/app';
import { apiAs } from '../api/client';
import { ensureState } from '../support/session';
import { BASE_URL, RUN_TAG, statePath } from '../support/env';
import { DEFAULT_IDENTITY } from '../identities';

type Cleanup = () => Promise<unknown>;

type Fixtures = {
  /** Page objects on the default identity's page. */
  app: App;
  /** The API as the default identity. */
  api: APIRequestContext;
  /** A page signed in as another identity, signing in once if its saved login is stale. */
  asIdentity: (name: string) => Promise<{ page: Page; app: App; api: APIRequestContext }>;
  /** Records the spec creates: a unique tagged name, and a cleanup that runs even when the spec fails. */
  data: { name: (what: string) => string; track: (cleanup: Cleanup) => void };
};

export const test = base.extend<Fixtures>({
  app: async ({ page }, use) => {
    await use(new App(page));
  },
  api: async ({ playwright }, use) => {
    const api = await apiAs(playwright, statePath(DEFAULT_IDENTITY));
    await use(api);
    await api.dispose();
  },
  asIdentity: async ({ browser, playwright }, use, info) => {
    const opened: { close: () => Promise<unknown> }[] = [];
    await use(async (name) => {
      const { file, reused } = await ensureState(browser, name);
      info.annotations.push({ type: `login:${name}`, description: reused ? 'reused' : 'signed in' });
      const context = await browser.newContext({ baseURL: BASE_URL, storageState: file });
      const api = await apiAs(playwright, file);
      opened.push(context, { close: () => api.dispose() });
      const page = await context.newPage();
      return { page, app: new App(page), api };
    });
    for (const o of opened.reverse()) await o.close();
  },
  data: async ({}, use, info) => {
    const cleanups: Cleanup[] = [];
    let n = 0;
    await use({
      name: (what) => `${RUN_TAG}-${what}-w${info.workerIndex}-${info.repeatEachIndex}-${++n}`,
      track: (cleanup) => void cleanups.push(cleanup),
    });
    for (const c of cleanups.reverse()) await c().catch((e) => console.warn(`cleanup failed: ${e}`));
  },
});

export { expect };

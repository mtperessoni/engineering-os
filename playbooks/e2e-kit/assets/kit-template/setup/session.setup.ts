// `npm run session -- <identity>` (plan 071): the browser tool explores signed in as a spec would. A valid saved
// login is reused, a stale one signs in again, the home tenant is checked, and an init script beside the login keeps
// what a storage state cannot: overlays hidden, the app's flags preset, the sessionStorage keys restored.
import fs from 'node:fs';
import { test as setup } from '@playwright/test';
import { identity } from '../identities';
import { ensureState, isFresh } from '../support/session';
import { mcpInitPath, mcpInitScript, prepareContext } from '../support/page-prep';
import { verifyHome } from '../capabilities/tenant';
import { BASE_URL, statePath } from '../support/env';

const NAME = process.env.E2E_SESSION_IDENTITY ?? '';

setup(`session for the browser tool: ${NAME}`, async ({ browser }) => {
  setup.setTimeout(150_000);
  const who = identity(NAME);
  const before = isFresh(statePath(who.name));
  // The login annotation comes before the sign-in, so the scrub drops this test's trace even when the sign-in throws
  // (a fresh file can still be rejected and signed in again, so it is never marked `reused` here).
  setup.info().annotations.push({ type: 'login', description: before ? 'checked a fresh saved login' : 'signed in' });
  const { file } = await ensureState(browser, who.name);
  if (who.home !== undefined) {
    const context = await browser.newContext({ baseURL: BASE_URL, storageState: file });
    try {
      await prepareContext(context, file);
      const page = await context.newPage();
      await page.goto('/');
      await verifyHome(page, who);
    } finally {
      await context.close();
    }
  }
  fs.writeFileSync(mcpInitPath(file), mcpInitScript(file));
});

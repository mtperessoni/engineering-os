// The setup project: makes sure the default identity has a valid saved login, in its home tenant, before any spec
// runs. Other identities sign in lazily, through the `asIdentity` fixture, the first time a spec asks for them.
import { test as setup } from '@playwright/test';
import { DEFAULT_IDENTITY, identity } from '../identities';
import { ensureState, isFresh } from '../support/session';
import { prepareContext } from '../support/page-prep';
import { verifyHome } from '../capabilities/tenant';
import { BASE_URL, statePath } from '../support/env';

setup(`saved login for ${DEFAULT_IDENTITY}`, async ({ browser }) => {
  setup.setTimeout(150_000);
  const who = identity(DEFAULT_IDENTITY);
  const before = isFresh(statePath(who.name));
  const { file, reused } = await ensureState(browser, who.name);
  setup.info().annotations.push({ type: 'login', description: reused ? 'reused' : before ? 'expired, signed in again' : 'signed in' });
  if (who.home === undefined) return;
  const context = await browser.newContext({ baseURL: BASE_URL, storageState: file });
  try {
    await prepareContext(context, file);
    const page = await context.newPage();
    await page.goto('/');
    await verifyHome(page, who);
  } finally {
    await context.close();
  }
});

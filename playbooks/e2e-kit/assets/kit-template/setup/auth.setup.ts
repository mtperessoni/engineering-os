// The setup project: makes sure the default identity has a valid saved login, in its home tenant, before any spec
// runs. Other identities sign in lazily, through the `asIdentity` fixture, the first time a spec asks for them.
import { test as setup } from '@playwright/test';
import { DEFAULT_IDENTITY, identity } from '../identities';
import { ensureState, isFresh } from '../support/session';
import { verifyHome } from '../capabilities/tenant';
import { statePath } from '../support/env';

setup(`saved login for ${DEFAULT_IDENTITY}`, async ({ browser }) => {
  setup.setTimeout(150_000);
  const who = identity(DEFAULT_IDENTITY);
  const before = isFresh(statePath(who.name));
  // The home tenant check runs in the page ensureState already opens, on a reused login too (plan 104 S2).
  const { reused } = await ensureState(browser, who.name, who.home === undefined ? undefined : (page) => verifyHome(page, who));
  setup.info().annotations.push({ type: 'login', description: reused ? 'reused' : before ? 'expired, signed in again' : 'signed in' });
});

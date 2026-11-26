// The setup project: makes sure the default identity has a valid saved login before any spec runs. Other identities
// sign in lazily, through the `asIdentity` fixture, the first time a spec asks for them.
import { test as setup } from '@playwright/test';
import { DEFAULT_IDENTITY } from '../identities';
import { ensureState, isFresh } from '../support/session';
import { statePath } from '../support/env';

setup(`saved login for ${DEFAULT_IDENTITY}`, async ({ browser }) => {
  setup.setTimeout(150_000);
  const before = isFresh(statePath(DEFAULT_IDENTITY));
  const { reused } = await ensureState(browser, DEFAULT_IDENTITY);
  setup.info().annotations.push({ type: 'login', description: reused ? 'reused' : before ? 'expired, signed in again' : 'signed in' });
});

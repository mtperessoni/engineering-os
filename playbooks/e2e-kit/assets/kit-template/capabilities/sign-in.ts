// sign-in: signs an identity in on a fresh page and probes a page for a live session. The setup and `asIdentity` use it;
// a spec never signs in itself. Doc: docs/capabilities/sign-in.md.
import type { Page } from '@playwright/test';
import { adapter } from '../adapter';
import { required } from '../support/env';
import type { Identity } from '../identities';
import { chooseTenant } from './tenant';

/** Signs in and, when the identity has a `home` tenant, lands there. A rejected login is a blocker, never retried. */
export async function signIn(page: Page, who: Identity): Promise<void> {
  const a = adapter.signIn;
  await page.goto(a.start ?? '/');
  await a.submit(page, { user: required(who.userEnv), password: required(who.passEnv) }, who);
  if (!(await isSignedIn(page, 60_000))) throw new Error(`login rejected for ${who.userEnv}: a blocker, never retried`);
  if (who.home) await chooseTenant(page, who.home);
}

/** The session probe: true when the page shows a signed-in app within the timeout. */
export async function isSignedIn(page: Page, timeout = 10_000): Promise<boolean> {
  return adapter.signIn
    .signedIn(page)
    .waitFor({ state: 'visible', timeout })
    .then(() => true, () => false);
}

// How this app signs in and how a page tells it is signed in: the only two functions a project must adapt.
// The harvest fills them from the login the project's past runs already proved; keep user-facing locators.
import type { Page } from '@playwright/test';
import { required } from './env';
import type { Identity } from '../identities';

/** Signs in through the app's own login form and waits until the app is usable. */
export async function login(page: Page, who: Identity): Promise<void> {
  await page.goto('/');
  await page.getByLabel(/user ?name|e-?mail/i).fill(required(who.userEnv));
  await page.getByLabel(/password/i).fill(required(who.passEnv));
  await page.getByRole('button', { name: /sign in|log in/i }).click();
  // A rejected login is an identity blocker: fail here, by env-var name, so no spec fails later on a selector.
  if (!(await isLoggedIn(page, { timeout: 60_000 }))) throw new Error(`login rejected for ${who.userEnv}: a blocker, never retried`);
}

/** The session probe: true when the page shows a signed-in app. Used to trust a saved state or replace it. */
export async function isLoggedIn(page: Page, { timeout = 10_000 } = {}): Promise<boolean> {
  return page
    .getByRole('button', { name: /sign out|log out|account/i })
    .waitFor({ state: 'visible', timeout })
    .then(() => true, () => false);
}

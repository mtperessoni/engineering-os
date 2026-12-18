// One login per identity, reused across specs and across runs: a saved state is trusted while it is fresh and the
// session probe passes; only then does the kit sign in again.
import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Page } from '@playwright/test';
import { BASE_URL, STATE_TTL_MIN, statePath } from './env';
import { isSignedIn, signIn } from '../capabilities/sign-in';
import { prepareContext, saveSessionStorage } from './page-prep';
import { identity } from '../identities';

/** The sign-in's action and navigation timeout, above the kit's bounded ones. */
const SIGN_IN_TIMEOUT = 60_000;

/** A saved state younger than the TTL. */
export function isFresh(file: string, ttlMin = STATE_TTL_MIN): boolean {
  try {
    return Date.now() - fs.statSync(file).mtimeMs < ttlMin * 60_000;
  } catch {
    return false;
  }
}

/** The path of a valid saved state for the identity, signing in only when the saved one is stale or rejected. `check`, when
 *  given, runs on the signed-in page at '/' of the context this call already opens (the home tenant check), so no caller opens
 *  a second browser context for it; it throws to fail the login. */
export async function ensureState(browser: Browser, name: string, check?: (page: Page) => Promise<void>): Promise<{ file: string; reused: boolean }> {
  const file = statePath(name);
  if (isFresh(file)) {
    const context = await browser.newContext({ baseURL: BASE_URL, storageState: file });
    try {
      await prepareContext(context, file);
      const page = await context.newPage();
      await page.goto('/');
      if (await isSignedIn(page)) {
        if (check) await check(page);
        return { file, reused: true };
      }
    } finally {
      await context.close();
    }
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // An explicit empty state: inside a test, newContext inherits the project's storageState, so without it the
  // sign-in page would open already signed in with the stale session and never show its form.
  const context = await browser.newContext({ baseURL: BASE_URL, storageState: { cookies: [], origins: [] } });
  // The kit's bounded timeouts (playwright.config.ts) apply to this context too; a sign-in through a single sign-on
  // redirect chain can take longer, inside the setup's own 150 s.
  context.setDefaultNavigationTimeout(SIGN_IN_TIMEOUT);
  context.setDefaultTimeout(SIGN_IN_TIMEOUT);
  await prepareContext(context);
  const page = await context.newPage();
  await signIn(page, identity(name));
  // sessionStorage is not part of a saved state: the keys the catalog names are kept beside it.
  await saveSessionStorage(page, file);
  // Written aside, then renamed: two workers or sessions signing in at once never leave a half-written state.
  const partial = `${file}.${process.pid}.partial`;
  try {
    await context.storageState({ path: partial });
    if (check) {
      await page.goto('/');
      await check(page);
    }
  } finally {
    await context.close();
  }
  fs.renameSync(partial, file);
  return { file, reused: false };
}

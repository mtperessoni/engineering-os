// One login per identity, reused across specs and across runs: a saved state is trusted while it is fresh and the
// session probe passes; only then does the kit sign in again.
import fs from 'node:fs';
import path from 'node:path';
import type { Browser } from '@playwright/test';
import { BASE_URL, STATE_TTL_MIN, statePath } from './env';
import { isLoggedIn, login } from './login';
import { identity } from '../identities';

/** A saved state younger than the TTL. */
export function isFresh(file: string, ttlMin = STATE_TTL_MIN): boolean {
  try {
    return Date.now() - fs.statSync(file).mtimeMs < ttlMin * 60_000;
  } catch {
    return false;
  }
}

/** The path of a valid saved state for the identity, signing in only when the saved one is stale or rejected. */
export async function ensureState(browser: Browser, name: string): Promise<{ file: string; reused: boolean }> {
  const file = statePath(name);
  if (isFresh(file)) {
    const context = await browser.newContext({ baseURL: BASE_URL, storageState: file });
    const page = await context.newPage();
    await page.goto('/');
    const ok = await isLoggedIn(page);
    await context.close();
    if (ok) return { file, reused: true };
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // An explicit empty state: inside a test, newContext inherits the project's storageState, so without it the
  // sign-in page would open already signed in with the stale session and never show its form.
  const context = await browser.newContext({ baseURL: BASE_URL, storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await login(page, identity(name));
  // Written aside, then renamed: two workers or sessions signing in at once never leave a half-written state.
  const partial = `${file}.${process.pid}.partial`;
  await context.storageState({ path: partial });
  await context.close();
  fs.renameSync(partial, file);
  return { file, reused: false };
}

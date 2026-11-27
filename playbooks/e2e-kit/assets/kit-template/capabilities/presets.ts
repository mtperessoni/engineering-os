// Ready adapter sections for the common cases. The adapter imports these; they import no capability, so the adapter and
// the capabilities never import each other.
import type { Page } from '@playwright/test';
import type { SignInAdapter, TenantAdapter } from './types';

/** A sign-in form on the app's own page: a user field, a password field and a submit button, found by label and name. */
export function formSignIn(o: { start?: string; user?: RegExp | string; password?: RegExp | string; submit?: RegExp | string; signedIn?: RegExp | string } = {}): SignInAdapter {
  return {
    start: o.start ?? '/',
    async submit(page, { user, password }) {
      await page.getByLabel(o.user ?? /user ?name|e-?mail|login/i).fill(user);
      await page.getByLabel(o.password ?? /password/i).fill(password);
      await page.getByRole('button', { name: o.submit ?? /sign in|log in/i }).click();
    },
    // Never "account" by default: a sign-in page's "Create account" would pass for a signed-in page, so a rejected login
    // would surface later at a selector instead of at the setup (review, 2026-11-27).
    signedIn: (page: Page) => page.getByRole('button', { name: o.signedIn ?? /\b(sign|log) ?out\b/i }),
  };
}

/** An app with no tenants: there is one, `default`, and asking for another fails as an identity problem. */
export function singleTenant(): TenantAdapter {
  return {
    current: async () => 'default',
    async choose(_page, tenant) {
      if (tenant !== 'default') throw new Error(`TENANT_NOT_REACHED: ${tenant}: this app has no tenants (adapter.tenant is singleTenant())`);
    },
  };
}

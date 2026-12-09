// tenant: which property, organisation or account a page works in, and switching it. Doc: docs/capabilities/tenant.md.
import { expect, type Page } from '@playwright/test';
import { adapter } from '../adapter';
import type { Identity } from '../identities';
import { isAdapted } from './adapt';
import { headersIn, headersOf, homeMismatch } from './headers';

const HOME_WAIT_MS = 15_000;
const section = () =>(isAdapted(adapter.tenant) ? adapter.tenant : undefined);

/** Headers a tenant needs on an API call besides the token (`./headers.ts`); throws when the tenant is not adapted. */
export function tenantHeaders(tenant: string): Record<string, string> {
  return headersIn(section(), tenant);
}

/** The headers an identity's `api` carries: its home tenant's, then its own from `identities.ts` (a shard header). */
export function apiHeadersOf(who: Identity): Record<string, string> {
  return headersOf(section(), who);
}

/** Puts the page in the tenant, through the app's own picker, and proves it took: a tenant the identity cannot reach
 * fails here by name, an identity problem, never later as a missing row. */
export async function chooseTenant(page: Page, tenant: string): Promise<void> {
  const t = adapter.tenant;
  if (!isAdapted(t)) {
    throw new Error(`CAPABILITY_NOT_ADAPTED: tenant: ${tenant} is asked (an identity's home or a spec) but adapter.tenant is not filled; fill it, or use singleTenant() and drop the home (docs/capabilities/tenant.md)`);
  }
  if ((await t.current(page)) === tenant) return;
  await t.choose(page, tenant);
  const now = await t.current(page);
  if (now !== tenant) {
    throw new Error(`TENANT_NOT_REACHED: ${tenant} (the page shows ${now ?? 'none'}): the identity may not reach it; see environment.md, Identities`);
  }
}

/** Fails fast, by name, when a freshly loaded page of the identity is not in its home tenant: a wrong tenant shows
 * here in seconds, never as a missing row after a long wait (field kit eval, 2026-12-02). No home, or no tenant
 * section adapted: nothing to check. */
export async function verifyHome(page: Page, who: Identity): Promise<void> {
  if (who.home === undefined || !isAdapted(adapter.tenant)) return;
  // A single-page app shows its tenant after the load event: read again until it shows the home, within a bound.
  let message = homeMismatch(who.name, who.home, await adapter.tenant.current(page));
  if (message) {
    await expect
      .poll(async () => (message = homeMismatch(who.name, who.home, await adapter.tenant.current(page))), { timeout: HOME_WAIT_MS, intervals: [500] })
      .toBeUndefined()
      .catch(() => undefined);
  }
  if (message) throw new Error(message);
}

export type TenantCapability = {
  current(): Promise<string | undefined>;
  choose(tenant: string): Promise<void>;
  /** Headers an API call needs to act in another tenant than the identity's home; empty when the adapter names none.
   * The identity's `api` already carries its home's. */
  headers(tenant: string): Record<string, string>;
};

export function tenantFor(page: Page): TenantCapability {
  return {
    current: () => adapter.tenant.current(page),
    choose: (tenant) => chooseTenant(page, tenant),
    headers: tenantHeaders,
  };
}

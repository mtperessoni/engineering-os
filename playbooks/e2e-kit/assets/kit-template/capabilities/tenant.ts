// tenant: which property, organisation or account a page works in, and switching it. Doc: docs/capabilities/tenant.md.
import type { Page } from '@playwright/test';
import { adapter } from '../adapter';
import type { Identity } from '../identities';
import { isAdapted } from './adapt';

/** Headers a tenant needs on an API call besides the token; empty when the tenant section names none. */
export function tenantHeaders(tenant: string): Record<string, string> {
  return isAdapted(adapter.tenant) ? (adapter.tenant.apiHeaders?.(tenant) ?? {}) : {};
}

/** The headers an identity's `api` carries: its home tenant's, then its own from `identities.ts` (a shard header). */
export function apiHeadersOf(who: Identity): Record<string, string> {
  return { ...(who.home ? tenantHeaders(who.home) : {}), ...who.apiHeaders };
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

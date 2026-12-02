// The headers an API call needs for a tenant. Type imports only, so a plain Node test can run it; `./tenant.ts` passes
// `adapter.tenant` when it is adapted, else `undefined`. Doc: docs/capabilities/tenant.md.
import type { TenantAdapter } from './types';
import type { Identity } from '../identities';

/** A tenant's headers besides the token; empty when the adapted section names none. A tenant asked of an unadapted
 * section throws, so a call never goes quietly to the default tenant. */
export function headersIn(t: TenantAdapter | undefined, tenant: string): Record<string, string> {
  if (!t) {
    throw new Error(`CAPABILITY_NOT_ADAPTED: tenant: headers for ${tenant} are asked (an identity's home or a spec) but adapter.tenant is not filled; fill it, or use singleTenant() and drop the home (docs/capabilities/tenant.md)`);
  }
  return t.apiHeaders?.(tenant) ?? {};
}

/** The headers an identity's `api` carries: its home tenant's first, then its own from `identities.ts` (a shard
 * header), which win on a clash. An identity with no home needs no tenant. */
export function headersOf(t: TenantAdapter | undefined, who: Identity): Record<string, string> {
  return { ...(who.home ? headersIn(t, who.home) : {}), ...who.apiHeaders };
}

/** Why a signed-in identity is not in its home tenant, or undefined when it is (or has no home). `./tenant.ts`'s
 * `verifyHome` throws it at the setup, so a wrong tenant fails in seconds, by name. */
export function homeMismatch(name: string, home: string | undefined, now: string | undefined): string | undefined {
  if (home === undefined || now === home) return undefined;
  return `TENANT_MISMATCH: ${name} signed in to ${now ?? 'none'}, its home is ${home}: the login may lack that tenant, or the sign-in chose another; see environment.md, Identities`;
}

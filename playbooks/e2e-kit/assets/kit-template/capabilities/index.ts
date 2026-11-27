// The `user` a spec drives: every capability bound to the spec's page, API and data registry. Index of the docs:
// docs/capabilities/README.md. Core-owned: copied from the template, never edited in a kit (a harvest copies it again;
// `build --upgrade` is planned); a project changes `adapter/index.ts` instead.
import type { APIRequestContext, Page } from '@playwright/test';
import { apiFor, type ApiCapability } from './api';
import { lookupFor, type LookupCapability } from './lookup';
import { navigateFor, type NavigateCapability } from './navigate';
import { recordsFor, type DataRegistry, type RecordsCapability } from './records';
import { tenantFor, type TenantCapability } from './tenant';

export type User = {
  tenant: TenantCapability;
  nav: NavigateCapability;
  records: RecordsCapability;
  lookup: LookupCapability;
  api: ApiCapability;
};

export function userFor(page: Page, api: APIRequestContext, data: DataRegistry): User {
  const records = recordsFor(api, data);
  return {
    tenant: tenantFor(page),
    nav: navigateFor(page),
    records,
    lookup: lookupFor(api, records),
    api: apiFor(api),
  };
}

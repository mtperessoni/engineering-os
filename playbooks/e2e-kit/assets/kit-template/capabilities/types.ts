// What a project tells each capability about its app. One `ProjectAdapter` per kit, in `adapter/index.ts`; each section
// is documented in `docs/capabilities/<capability>.md`. Values are mechanisms (locators, routes, API calls), never a
// secret: logins come from the environment through `identities.ts`.
import type { APIRequestContext, Locator, Page } from '@playwright/test';
import type { Identity } from '../identities';

/** sign-in: how a fresh page signs in, and how a page shows it is signed in (the session probe). */
export type SignInAdapter = {
  /** Where signing in starts; default `/`. */
  start?: string;
  /** Fills and submits the sign-in, including any identity-provider redirect, with values the capability read. */
  submit(page: Page, credentials: { user: string; password: string }, who: Identity): Promise<void>;
  /** Visible only on a signed-in app. */
  signedIn(page: Page): Locator;
};

/** tenant: the property, organisation or account a page works in. */
export type TenantAdapter = {
  /** The tenant the page shows now, or undefined when none is chosen. */
  current(page: Page): Promise<string | undefined>;
  /** Chooses a tenant through the app's own picker or switcher. */
  choose(page: Page, tenant: string): Promise<void>;
  /** Headers the API needs to act in a tenant, besides the token. */
  apiHeaders?(tenant: string): Record<string, string>;
};

/** A menu step: the visible name of a link or menu item, or a locator for anything else. */
export type MenuStep = string | RegExp | ((page: Page) => Locator);

/** navigate: one entry per area the catalog lists. */
export type Area = {
  /** A direct route (`/jobs`, `/#/tickets`), when the area has one. */
  route?: string;
  /** The clicks a user makes to get there, when there is no route or the spec must use the menu. */
  menu?: MenuStep[];
  /** What is visible once the area has loaded its data. */
  ready(page: Page): Locator;
};
export type NavAdapter = { areas: Record<string, Area> };

/** A record the API returned; `id` is what `remove` and `read` take. */
export type Rec = { id: string | number; [field: string]: unknown };

/** records: one entry per kind of record specs make. */
export type RecordKind = {
  /** Makes one record; `name` carries the run tag, so a leftover is found by it. */
  create(api: APIRequestContext, fields: { name: string } & Record<string, unknown>): Promise<Rec>;
  /** Deletes one record; true when it is gone, a 404 included, false when it could not be removed. */
  remove(api: APIRequestContext, id: string | number): Promise<boolean>;
  read?(api: APIRequestContext, id: string | number): Promise<Rec>;
  update?(api: APIRequestContext, id: string | number, fields: Record<string, unknown>): Promise<Rec>;
  /** The records whose name carries the tag, so the teardown finds what a killed run left. */
  tagged?(api: APIRequestContext, tag: string): Promise<Rec[]>;
};
export type RecordsAdapter = Record<string, RecordKind>;

/** lookup: one finder per kind of record specs read but do not make (a seeded room, a user in a role). */
export type Where = Record<string, unknown>;
export type LookupAdapter = Record<string, (api: APIRequestContext, where: Where) => Promise<Rec | undefined>>;

/** api: what differs from the defaults. `servers`: a back end with more than one GraphQL server (one for writes,
 * another for reads) names each; `url` is its origin when it is not the API's, `graphqlPath` its path there. */
export type ApiAdapter = { graphqlPath?: string; servers?: Record<string, { graphqlPath: string; url?: string }> };

export type ProjectAdapter = {
  signIn: SignInAdapter;
  tenant: TenantAdapter;
  nav: NavAdapter;
  records: RecordsAdapter;
  lookup: LookupAdapter;
  api: ApiAdapter;
};

// API helpers: make and remove the data a spec needs without clicking through the UI. Each create helper takes the
// run tag in the record's name, so `sweep` can find a leftover. The harvest moves the project's proven calls here.
import fs from 'node:fs';
import type { APIRequestContext } from '@playwright/test';
import { API_URL } from '../support/env';
import { sessionPath } from '../support/page-prep';

type Playwright = { request: { newContext: (o: object) => Promise<APIRequestContext> } };

/** The localStorage key that holds the app's token (a regex source in E2E_TOKEN_KEY; the catalog names it). */
const TOKEN_KEY = new RegExp(process.env.E2E_TOKEN_KEY ?? 'token', 'i');

/** The bearer token in a stored value: the value itself, or the access token inside a stored JSON response. */
function tokenOf(value: string | null | undefined): string | undefined {
  if (!value || value === 'null') return undefined;
  let v: unknown;
  try {
    v = JSON.parse(value);
  } catch {
    return value; // a bare token
  }
  if (typeof v === 'string') return v || undefined; // a token stored with JSON.stringify
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    const t = o.access_token ?? o.accessToken ?? o.token ?? o.id_token;
    return typeof t === 'string' && t ? t : undefined;
  }
  return undefined;
}

/** Headers that authenticate an API call as the identity whose saved login is `stateFile`: the token the browser
 * login stored, so an API call needs no second sign-in, plus the identity's own headers (a tenant or shard header the
 * back end requires, from `identities.ts`). The token is looked up in the saved localStorage, then in the
 * sessionStorage copy `page-prep.ts` keeps beside it. Adapt the token's place per project. */
export function authHeaders(stateFile: string, extra: Record<string, string> = {}): Record<string, string> {
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8')) as { origins?: { localStorage: { name: string; value: string }[] }[] };
  let session: Record<string, string> = {};
  try {
    session = (JSON.parse(fs.readFileSync(sessionPath(stateFile), 'utf8')) as { values?: Record<string, string> }).values ?? {};
  } catch {
    session = {}; // no sessionStorage kept for this login
  }
  const stored =
    state.origins?.flatMap((o) => o.localStorage).find((e) => TOKEN_KEY.test(e.name))?.value ??
    Object.entries(session).find(([k]) => TOKEN_KEY.test(k))?.[1];
  const token = stored ? tokenOf(stored) : undefined;
  return { ...(token ? { authorization: `Bearer ${token}` } : {}), ...extra };
}

/** An API context for one identity. `baseURL` defaults to API_URL; a back end with a second server (writes on one,
 * reads on another) gets one context per server. */
export async function apiAs(playwright: Playwright, stateFile: string, extra: Record<string, string> = {}, baseURL = API_URL): Promise<APIRequestContext> {
  return playwright.request.newContext({ baseURL, extraHTTPHeaders: authHeaders(stateFile, extra), storageState: stateFile });
}

/** One GraphQL call; throws on a transport error or a GraphQL error so a spec fails at the setup, not later. */
export async function gql<T>(api: APIRequestContext, query: string, variables: object = {}, path = '/graphql'): Promise<T> {
  const res = await api.post(path, { data: { query, variables } });
  if (!res.ok()) throw new Error(`GraphQL ${res.status()}: ${(await res.text()).slice(0, 300)}`);
  const body = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (body.errors?.length) throw new Error(`GraphQL error: ${body.errors.map((e) => e.message).join('; ')}`);
  return body.data as T;
}

/** A record a spec made, written by `data.record` so the sweep can delete it even when the API cannot search by name. */
export type Made = { kind: string; id: string; run: string };

/** Removes what a run left: every record in `made` (by kind and id) and every record whose name carries the tag.
 * `api` is already signed in with a saved login (the teardown passes it). A record already gone (a 404, because the
 * spec's own cleanup deleted it) counts as removed, never as an error. Returns how many were removed and the `made`
 * entries it could not handle (a kind with no branch, a failed delete), which the teardown keeps for a later sweep.
 * Adapt per project, one branch per kind the kit makes; by default it handles none and keeps them all. */
export async function sweep(api: APIRequestContext, tag: string, made: Made[] = []): Promise<{ removed: number; left: Made[] }> {
  void api;
  void tag;
  return { removed: 0, left: made };
}

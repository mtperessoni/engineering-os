// API helpers: make and remove the data a spec needs without clicking through the UI. Each create helper takes the
// run tag in the record's name, so `sweep` can find a leftover. The harvest moves the project's proven calls here.
import fs from 'node:fs';
import type { APIRequestContext } from '@playwright/test';
import { API_URL } from '../support/env';

type Playwright = { request: { newContext: (o: object) => Promise<APIRequestContext> } };

/** Headers that authenticate an API call as the identity whose saved login is `stateFile`. Adapt per project. */
export function authHeaders(stateFile: string): Record<string, string> {
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8')) as { origins?: { localStorage: { name: string; value: string }[] }[] };
  const token = state.origins?.flatMap((o) => o.localStorage).find((e) => /token/i.test(e.name))?.value;
  return token ? { authorization: `Bearer ${token}` } : {};
}

/** An API context for one identity. */
export async function apiAs(playwright: Playwright, stateFile: string): Promise<APIRequestContext> {
  return playwright.request.newContext({ baseURL: API_URL, extraHTTPHeaders: authHeaders(stateFile), storageState: stateFile });
}

/** One GraphQL call; throws on a transport error or a GraphQL error so a spec fails at the setup, not later. */
export async function gql<T>(api: APIRequestContext, query: string, variables: object = {}, path = '/graphql'): Promise<T> {
  const res = await api.post(path, { data: { query, variables } });
  if (!res.ok()) throw new Error(`GraphQL ${res.status()}: ${(await res.text()).slice(0, 300)}`);
  const body = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (body.errors?.length) throw new Error(`GraphQL error: ${body.errors.map((e) => e.message).join('; ')}`);
  return body.data as T;
}

/** Removes every record whose name carries the tag; returns how many. Adapt per project; none by default. */
export async function sweep(_playwright: Playwright, _tag: string): Promise<number> {
  return 0;
}

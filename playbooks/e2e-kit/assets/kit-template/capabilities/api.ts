// api: the API as the spec's identity, from its saved login (cookies and the token the browser stored), with a GraphQL
// call that fails loudly, on the default server or on one the adapter names. Doc: docs/capabilities/api.md.
import type { APIRequestContext } from '@playwright/test';
import { adapter } from '../adapter';
import { gql } from '../api/client';

export type ApiCapability = {
  /** The request context itself, for REST: `user.api.raw.get('/api/me')`. */
  raw: APIRequestContext;
  /** One GraphQL operation; throws on a transport or GraphQL error, with the server's message. `server`: a name from
   * `adapter.api.servers`; omitted, the default `graphqlPath`. */
  gql<T>(query: string, variables?: object, server?: string): Promise<T>;
};

/** Where a GraphQL call goes: a path on the API's origin, or the full URL of a named server on another origin. */
export function graphqlTarget(server?: string): string {
  if (server === undefined) return adapter.api.graphqlPath ?? '/graphql';
  const s = adapter.api.servers?.[server];
  if (!s) throw new Error(`UNKNOWN_SERVER: ${server}: name it in adapter.api.servers (docs/capabilities/api.md)`);
  return s.url ? new URL(s.graphqlPath, s.url).href : s.graphqlPath;
}

export function apiFor(api: APIRequestContext): ApiCapability {
  return {
    raw: api,
    gql: <T>(query: string, variables: object = {}, server?: string) => gql<T>(api, query, variables, graphqlTarget(server)),
  };
}

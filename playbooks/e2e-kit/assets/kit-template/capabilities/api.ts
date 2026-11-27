// api: the API as the spec's identity, from its saved login (cookies and the token the browser stored), with a GraphQL
// call that fails loudly. Doc: docs/capabilities/api.md.
import type { APIRequestContext } from '@playwright/test';
import { adapter } from '../adapter';
import { gql } from '../api/client';

export type ApiCapability = {
  /** The request context itself, for REST: `user.api.raw.get('/api/me')`. */
  raw: APIRequestContext;
  /** One GraphQL operation; throws on a transport or GraphQL error, with the server's message. */
  gql<T>(query: string, variables?: object): Promise<T>;
};

export function apiFor(api: APIRequestContext): ApiCapability {
  return {
    raw: api,
    gql: <T>(query: string, variables: object = {}) => gql<T>(api, query, variables, adapter.api.graphqlPath ?? '/graphql'),
  };
}

// This project's adapter: what each capability needs to know about the app. `/e2e-kit build` fills it from the scan of
// past runs, `harvest` from helpers runs proved; a run never edits it. A section left `notAdapted('<capability>')`
// makes that capability fail at first use, naming the field to fill, and `npm run check` lists it. Each section's doc:
// docs/capabilities/<capability>.md. Mechanisms only (locators, routes, API calls); logins come from identities.ts.
import { notAdapted } from '../capabilities/adapt';
import { formSignIn } from '../capabilities/presets';
import type { ProjectAdapter } from '../capabilities/types';

export const adapter: ProjectAdapter = {
  // sign-in.md: the app's own form by default; an identity-provider redirect writes its own `submit`.
  signIn: formSignIn(),
  // tenant.md: `singleTenant()` for an app with none.
  tenant: notAdapted('tenant'),
  // navigate.md: one entry per catalog area, `{ route, menu, ready }`.
  nav: notAdapted('navigate'),
  // records.md: one entry per kind specs make, `{ create, remove, read, update, tagged }`.
  records: notAdapted('records'),
  // lookup.md: one finder per kind specs read but do not make.
  lookup: notAdapted('lookup'),
  // api.md: `graphqlPath` when it is not /graphql.
  api: {},
};

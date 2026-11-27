# Capabilities

Read when: a spec needs a user action the kit already knows (sign in, a tenant, an area, a record, a lookup, an API call), or a capability throws `CAPABILITY_NOT_ADAPTED`. Read this index, then only the docs of the capabilities the spec uses.

A spec reaches them through the `user` fixture: `test('…', async ({ user }) => { … })`. Each capability is generic. This project's details are in `adapter/index.ts`, and `npm run check` prints which sections are adapted. One not adapted fails at first use with `CAPABILITY_NOT_ADAPTED: <capability>.<field>`, naming the field and this folder's doc. While it proves, a run never edits `capabilities/` or `adapter/`: a gap goes in its report. At its Finish, the run's Kit retro fills a `notAdapted` section the run proved, and a harvest does the rest. `capabilities/` changes only in Core.

| Capability | What it does | Read when |
|---|---|---|
| [sign-in](sign-in.md) | signs an identity in once, probes a saved session | a login fails, or the app's sign-in changed |
| [tenant](tenant.md) | the property, org or account a page works in; choosing and proving it | a spec needs a tenant other than the identity's home, or `TENANT_NOT_REACHED` |
| [navigate](navigate.md) | `user.nav.to('<area>')`, by route or menu, waiting until the area loaded | every spec that opens a screen; `AREA_NOT_MAPPED` |
| [records](records.md) | `user.records.create('<kind>')`: a tagged record, cleaned up even when the spec fails | a spec changes or needs its own record |
| [lookup](lookup.md) | `user.lookup.find('<kind>', where)`: a record that already exists in a state | a spec reads seeded or shared data; `DATA_MISSING` |
| [api](api.md) | `user.api.gql(...)`, `user.api.raw`: the API as the spec's identity | data or a check through the API, or a back-end spec with no browser (`@api`) |

A second identity has its own: `const { user: admin } = await asIdentity('admin')`.

// The logins the kit can use, by role. The project's environment.md (Test identities and roles) is the canonical list;
// this file mirrors it as data the code reads. Env-var names only: a value never appears here.
export type Identity = {
  /** Short name used in specs and state files: `asIdentity('supervisor')`. */
  name: string;
  /** What the login can do, as the catalog says (role, permissions). */
  role: string;
  userEnv: string;
  passEnv: string;
  /** The tenant (a property, an org) sign-in puts the login in, through `adapter.tenant`; unset when the app has none. */
  home?: string;
  /** Headers tied to this login besides its token (a shard header), never a secret. A tenant header lives in
   * `adapter.tenant.apiHeaders`, sent for the `home`. */
  apiHeaders?: Record<string, string>;
};

export const IDENTITIES: Identity[] = [
  { name: 'default', role: '{the role most specs use}', userEnv: 'E2E_USER', passEnv: 'E2E_PASS' },
];

export const DEFAULT_IDENTITY = process.env.E2E_IDENTITY ?? IDENTITIES[0].name;

export function identity(name: string): Identity {
  const found = IDENTITIES.find((i) => i.name === name);
  // A spec never registers one itself: the setup and the next run would not see it (check-kit refuses it).
  if (!found) throw new Error(`no identity "${name}" in identities.ts: add it from environment.md (Test identities and roles)`);
  return found;
}

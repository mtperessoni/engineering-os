// Tests for plan 067 slice 6: the kit fixes the eval found, ships its own guides loaded on demand, reusable widget
// objects, a catalog check, the generic traps past runs paid for, and an API-only shape for a back end. Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

const T = { timeout: 5000 };
const DIR = path.resolve(import.meta.dirname, '..', '..', 'playbooks', 'e2e-kit');
const read = (rel) => fs.readFileSync(path.join(DIR, rel), 'utf8');
const tmpl = (rel) => read(path.join('assets', 'kit-template', rel));

test('the sweep reuses the saved login: no sign-in by password on every invocation', T, () => {
  // Eval finding 4: each kit run made one login, from a sweep that posted the password.
  const td = tmpl('setup/cleanup.teardown.ts');
  // Each identity's saved login, and an identity with none keeps its entries (review, 2026-11-27).
  assert.match(td, /const file = statePath\(who\)/);
  assert.match(td, /fs\.existsSync\(file\) \? apiAs\(playwright, file/);
  assert.match(tmpl('capabilities/records.ts'), /export async function sweep\(apiOf: ApiOf, tag: string/);
  // No credential is read where the sweep runs: no env-var password, no login call.
  for (const f of ['setup/cleanup.teardown.ts', 'api/client.ts', 'capabilities/records.ts']) assert.doesNotMatch(tmpl(f), /passEnv|required\(|signIn\(|login\(|\/session'/, f);
});

test('a red at the base waits at most 10 s per assertion', T, () => {
  // Eval finding 3: a 15 s expect timeout made every base red wait 15 s.
  const m = tmpl('playwright.config.ts').match(/expect: \{ timeout: (\d+)_?(\d*) \}/);
  assert.ok(m, 'an expect timeout is set');
  assert.ok(Number(m[1] + m[2]) <= 10000, 'at most 10 s');
});

test('the widgets apps repeat are component objects, reachable from App', T, () => {
  // Eval finding 2: runs wrote raw locators for tabs, dialogs and lists the kit could have held.
  const c = tmpl('pages/components.ts');
  for (const k of ['Tabs', 'ConfirmDialog', 'Toast', 'Pager', 'VirtualList', 'Select', 'Table']) assert.match(c, new RegExp(`export class ${k}\\b`), k);
  assert.match(tmpl('pages/app.ts'), /from '\.\/components'/);
});

test('the catalog names only what the kit has: a check runs before every commit', T, () => {
  // Eval finding 1: the catalog named an API helper the kit did not have.
  assert.match(tmpl('scripts/check-kit.mjs'), /catalog\.md/);
  assert.match(tmpl('package.json'), /"check": "tsc --noEmit && node scripts\/check-kit\.mjs"/);
  assert.match(read('SKILL.md'), /`npm run check`/);
});

test('check-kit passes a catalog that names what the kit has and fails each name or path it lacks', T, () => {
  const kit = fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-kit-catalog-'));
  try {
    fs.mkdirSync(path.join(kit, 'scripts'));
    fs.copyFileSync(path.join(DIR, 'assets', 'kit-template', 'scripts', 'check-kit.mjs'), path.join(kit, 'scripts', 'check-kit.mjs'));
    fs.mkdirSync(path.join(kit, 'pages'));
    fs.mkdirSync(path.join(kit, 'api'));
    fs.mkdirSync(path.join(kit, 'specs', 'regression', 'tickets'), { recursive: true });
    fs.writeFileSync(path.join(kit, 'specs', 'regression', 'tickets', 'close.spec.ts'), '');
    fs.writeFileSync(path.join(kit, 'pages', 'app.ts'), 'export class TicketsPage {\n  async close(): Promise<void> {}\n}\n');
    fs.writeFileSync(path.join(kit, 'api', 'tickets.ts'), 'export async function createTicket() {}\n');
    const run = (rows) => {
      fs.writeFileSync(path.join(kit, 'catalog.md'), `# Catalog\n\n| Area | Regression specs | Page objects | Helper |\n|---|---|---|---|\n${rows}\n`);
      return spawnSync(process.execPath, [path.join(kit, 'scripts', 'check-kit.mjs')], { encoding: 'utf8', windowsHide: true });
    };
    const clean = run('| tickets | `specs/regression/tickets/close.spec.ts` | `TicketsPage`, `tickets.close()` | `createTicket` |');
    assert.equal(clean.status, 0, clean.stderr);
    // A bare name defined only as a method elsewhere is missing: `close` is a member of TicketsPage, not a helper.
    const bare = run('| tickets | `specs/regression/tickets/close.spec.ts` | `TicketsPage` | `close`, `closeTicketByApi` |');
    assert.equal(bare.status, 1);
    assert.match(bare.stderr, /close \(not defined/);
    assert.match(bare.stderr, /closeTicketByApi \(not defined/);
    // A fixture is a property of test.extend's object: its bare name in a Fixture column resolves.
    fs.mkdirSync(path.join(kit, 'fixtures'));
    fs.writeFileSync(path.join(kit, 'fixtures', 'index.ts'), 'export const test = base.extend({\n  asIdentity: async ({}, use) => use(null),\n});\n');
    fs.writeFileSync(path.join(kit, 'catalog.md'), '| Area | Fixture |\n|---|---|\n| tickets | `asIdentity` |\n');
    const fixture = spawnSync(process.execPath, [path.join(kit, 'scripts', 'check-kit.mjs')], { encoding: 'utf8', windowsHide: true });
    assert.equal(fixture.status, 0, fixture.stderr);
    const missingPath = run('| tickets | `specs/regression/tickets/reopen.spec.ts` | `TicketsPage` | `createTicket` |');
    assert.equal(missingPath.status, 1);
    assert.match(missingPath.stderr, /reopen\.spec\.ts \(no such path\)/);
  } finally {
    fs.rmSync(kit, { recursive: true, force: true });
  }
});

test('the kit carries its own guides, each read only when its task comes up', T, () => {
  const docs = fs.readdirSync(path.join(DIR, 'assets', 'kit-template', 'docs')).filter((f) => f.endsWith('.md'));
  // Five task guides; the API guide became docs/capabilities/api.md (plan 068), reached through the capability index.
  assert.ok(docs.length >= 5, 'five guides at least');
  assert.ok(fs.existsSync(path.join(DIR, 'assets', 'kit-template', 'docs', 'capabilities', 'README.md')), 'the capability index');
  const readme = tmpl('README.md');
  for (const d of docs) {
    assert.match(tmpl(`docs/${d}`), /^Read when:/m, d);
    assert.ok(readme.includes(`docs/${d}`), `README points to docs/${d}`);
  }
  assert.match(readme, /\| Read when \|/);
});

test('the generic traps past runs paid for seed every new catalog', T, () => {
  const u = read('references/ui-traps.md');
  assert.match(u, /^Read when:/m);
  for (const p of [/virtuali[sz]ed/i, /debounce/i, /toast|notification/i, /absence/i, /portal/i, /service worker/i, /realtime|websocket/i, /deployed build/i, /port/i, /node_modules/]) assert.match(u, p, String(p));
  assert.match(read('SKILL.md'), /`references\/ui-traps\.md`/);
});

test('what a saved login cannot keep is kept beside it, and every context is prepared before the app loads', T, () => {
  // Project research: a selected tenant in sessionStorage, a token inside a stored JSON response, a tenant header,
  // a dev-server overlay over the buttons, cleanup in a finally that a killed run never reached.
  const prep = tmpl('support/page-prep.ts');
  assert.match(prep, /E2E_SESSION_KEYS/);
  assert.match(prep, /webpack-dev-server-client-overlay/);
  assert.match(tmpl('support/session.ts'), /saveSessionStorage\(page, file\)/);
  assert.match(tmpl('fixtures/index.ts'), /context: async \(\{ context \}, use\) => \{\s*await prepareContext/);
  assert.match(tmpl('api/client.ts'), /access_token/);
  assert.match(tmpl('identities.ts'), /apiHeaders\?/);
  assert.match(tmpl('fixtures/index.ts'), /record: \(kind, id\)/);
  // Text checks only (the template is TypeScript, run by the fixture proof): an age guard exists, and the marker that
  // stops a second restore lives outside sessionStorage, so a sign-out's clear() is not undone.
  assert.match(tmpl('setup/cleanup.teardown.ts'), /ORPHAN_MIN/);
  assert.match(prep, /window\.name\.includes\(MARK\)/);
  assert.match(tmpl('api/client.ts'), /sessionPath\(stateFile\)/);
});

test('a run reads the kit README and only the guide it needs, with no throwaway spec to learn a screen', T, () => {
  const av = fs.readFileSync(path.resolve(DIR, '..', '_shared', 'ac-verify.md'), 'utf8');
  assert.match(av, /Read the kit's `README\.md`[^\n]*only the `docs\/` guide the task needs/);
  assert.match(av, /no throwaway spec to learn a screen: a recipe that gives the steps is written straight into the spec, and any other screen is explored live once/);
});

test('a back end with no screens gets an API-only kit: same logins and data, no browser', T, () => {
  const a = read('references/api-kit.md');
  assert.match(a, /^Read when:/m);
  assert.match(a, /@api/);
  assert.match(a, /gql\(/);
  assert.match(a, /no browser/i);
  assert.match(read('SKILL.md'), /`references\/api-kit\.md`/);
  assert.match(tmpl('docs/capabilities/api.md'), /gql\(/);
});

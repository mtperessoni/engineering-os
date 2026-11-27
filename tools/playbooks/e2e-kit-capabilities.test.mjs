// Plan 068 slice 1: the kit's capability layer. Runs re-implemented sign-in, tenant, navigation, records, lookups and
// API calls in up to 39 tickets each; the template now ships them generic, adapted per project in one file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const T = { timeout: 10000 };
const DIR = path.resolve(import.meta.dirname, '..', '..', 'playbooks', 'e2e-kit');
const TEMPLATE = path.join(DIR, 'assets', 'kit-template');
const tmpl = (rel) => fs.readFileSync(path.join(TEMPLATE, rel), 'utf8');
const CAPABILITIES = ['sign-in', 'tenant', 'navigate', 'records', 'lookup', 'api'];

test('the template ships the six base capabilities, a project adapter and one user fixture', T, () => {
  for (const c of [...CAPABILITIES, 'adapt', 'types', 'presets', 'index']) assert.ok(fs.existsSync(path.join(TEMPLATE, 'capabilities', `${c}.ts`)), c);
  const adapter = tmpl('adapter/index.ts');
  assert.match(adapter, /export const adapter: ProjectAdapter = \{/);
  // Unproved sections stay notAdapted, so a spec fails at the harness naming the field to fill, never at a selector.
  for (const c of ['tenant', 'navigate', 'records', 'lookup']) assert.match(adapter, new RegExp(`notAdapted\\('${c}'\\)`), c);
  assert.match(tmpl('fixtures/index.ts'), /user: async \(\{ page, api, data \}, use\) =>/);
  assert.ok(!fs.existsSync(path.join(TEMPLATE, 'support', 'login.ts')), 'sign-in lives in capabilities/, not support/login.ts');
  assert.match(tmpl('support/session.ts'), /from '\.\.\/capabilities\/sign-in'/);
  // No cycle: the adapter imports presets and types only, never a capability that imports the adapter back.
  assert.doesNotMatch(adapter, /from '\.\.\/capabilities\/(sign-in|tenant|navigate|records|lookup|api|index)'/);
  for (const c of CAPABILITIES) assert.doesNotMatch(tmpl(`capabilities/${c}.ts`), /export const adapter/, c);
});

test('an unadapted capability throws its name and field at first use, and reads as unadapted', T, async () => {
  const { notAdapted, isAdapted } = await import(pathToFileURL(path.join(TEMPLATE, 'capabilities', 'adapt.ts')).href);
  const nav = notAdapted('navigate');
  assert.throws(() => nav.areas, /CAPABILITY_NOT_ADAPTED: navigate\.areas.*docs\/capabilities\/navigate\.md/);
  assert.equal(isAdapted(nav), false);
  assert.equal(isAdapted({ areas: {} }), true);
  // Awaiting, printing or a symbol lookup never throws: only a real field does.
  assert.equal(nav.then, undefined);
  assert.equal(nav[Symbol.iterator], undefined);
});

test('npm run check lists which capabilities the project adapted', T, () => {
  assert.match(tmpl('package.json'), /"check": "tsc --noEmit && node scripts\/check-kit\.mjs"/);
  const kit = fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-kit-adapter-'));
  try {
    fs.mkdirSync(path.join(kit, 'scripts'));
    fs.mkdirSync(path.join(kit, 'adapter'));
    fs.copyFileSync(path.join(TEMPLATE, 'scripts', 'check-kit.mjs'), path.join(kit, 'scripts', 'check-kit.mjs'));
    fs.copyFileSync(path.join(TEMPLATE, 'adapter', 'index.ts'), path.join(kit, 'adapter', 'index.ts'));
    fs.writeFileSync(path.join(kit, 'catalog.md'), '# Catalog\n');
    const r = spawnSync(process.execPath, [path.join(kit, 'scripts', 'check-kit.mjs')], { encoding: 'utf8', windowsHide: true });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /adapter: adapted sign-in, api; not adapted tenant, navigate, records, lookup/);
  } finally {
    fs.rmSync(kit, { recursive: true, force: true });
  }
});

test('one doc per capability, found through one index, its interface a pointer into the code', T, () => {
  const index = tmpl('docs/capabilities/README.md');
  assert.match(index, /^Read when:/m);
  for (const c of CAPABILITIES) {
    assert.ok(index.includes(`(${c}.md)`), `the index links ${c}.md`);
    const doc = tmpl(`docs/capabilities/${c}.md`);
    for (const h of ['^Read when:', '^## Interface', '^## Adapter', '^## Traps']) assert.match(doc, new RegExp(h, 'm'), `${c}: ${h}`);
    // The interface is never copied: each pointer names a line of the capability's code that exports something.
    const pointers = [...doc.matchAll(/`capabilities\/([\w-]+)\.ts:(\d+)`/g)];
    assert.ok(pointers.length > 0, `${c} points into its code`);
    for (const [, file, line] of pointers) {
      const at = tmpl(`capabilities/${file}.ts`).split(/\r?\n/)[Number(line) - 1] ?? '';
      assert.match(at, /^export /, `${c}.md: capabilities/${file}.ts:${line} is not an export: "${at}"`);
    }
  }
  assert.match(tmpl('README.md'), /docs\/capabilities\/README\.md/);
  assert.match(tmpl('docs/writing-a-spec.md'), /user\.records\.create\(/);
});

test('the sweep is generic: it removes each recorded or tagged record through the adapter, no per-project branch', T, () => {
  const rec = tmpl('capabilities/records.ts');
  assert.match(rec, /export async function sweep\(apiOf: ApiOf, tag: string, made: Made\[\]/);
  assert.match(rec, /isAdapted\(adapter\.records\)/);
  assert.match(tmpl('setup/cleanup.teardown.ts'), /from '\.\.\/capabilities\/records'/);
  assert.doesNotMatch(tmpl('api/client.ts'), /function sweep/);
});

test('the sweep removes recorded and tagged records, keeps what it cannot remove, and survives a failing search', T, async () => {
  const { sweepKinds } = await import(pathToFileURL(path.join(TEMPLATE, 'capabilities', 'sweep.ts')).href);
  const removed = [];
  const kinds = {
    ticket: {
      remove: async (_api, id) => (id === 'stuck' ? false : (removed.push(`ticket:${id}`), true)),
      tagged: async (_api, tag) => [{ id: `t-${tag}` }],
    },
    room: {
      remove: async (_api, id) => {
        if (id === 'boom') throw new Error('500');
        removed.push(`room:${id}`);
        return true;
      },
      tagged: async () => {
        throw new Error('search down');
      },
    },
  };
  const made = [
    { kind: 'ticket', id: '1', run: 'r' },
    { kind: 'ticket', id: 'stuck', run: 'r' },
    { kind: 'room', id: '2', run: 'r' },
    { kind: 'room', id: 'boom', run: 'r' },
    { kind: 'unknown', id: '3', run: 'r' },
  ];
  const warn = console.warn;
  console.warn = () => {};
  try {
    const r = await sweepKinds(async () => ({}), 'e2e-x', made, kinds);
    assert.deepEqual(removed, ['ticket:1', 'room:2', 'ticket:t-e2e-x-']);
    assert.equal(r.removed, 3);
    assert.deepEqual(r.left.map((m) => m.id), ['stuck', 'boom', '3']);
  } finally {
    console.warn = warn;
  }
});

test('records are cleaned up before the API they call is disposed, for the default identity and each asIdentity', T, async () => {
  const fx = tmpl('fixtures/index.ts');
  assert.match(fx, /data: async \(\{ api: _api \}, use, info\)/, 'data depends on api, so api is torn down after the cleanups');
  assert.doesNotMatch(fx, /asIdentity: async \(\{[^}]*\bdata\b/, 'asIdentity keeps its own registry');
  // Review (2026-11-27): each closer is added right after what it closes, so a later failure leaks nothing.
  const body = fx.split('asIdentity: async')[1].split('data: async')[0];
  const at = (s) => { const i = body.indexOf(s); assert.ok(i >= 0, s); return i; };
  assert.ok(at('browser.newContext(') < at('teardown.add(() => context.close())') && at('teardown.add(() => context.close())') < at('prepareContext('), 'the context is closed even when its preparation throws');
  assert.ok(at('apiAs(') < at('teardown.add(() => api.dispose())') && at('teardown.add(() => api.dispose())') < at('teardown.add(own.flush)'));
  // The closers run newest first, and one that throws never skips the ones before it.
  const { closers } = await import(pathToFileURL(path.join(TEMPLATE, 'support', 'closers.ts')).href);
  const done = [];
  const c = closers();
  for (const [who, fails] of [['a:close', false], ['a:dispose', true], ['a:flush', false], ['b:close', false], ['b:dispose', false], ['b:flush', true]]) {
    c.add(async () => { done.push(who); if (fails) throw new Error(who); });
  }
  const warn = console.warn;
  console.warn = () => {};
  try { await c.run('test'); } finally { console.warn = warn; }
  assert.deepEqual(done, ['b:flush', 'b:dispose', 'b:close', 'a:flush', 'a:dispose', 'a:close']);
});

test('an identity\'s api carries its home tenant\'s headers, then its own; a tenant asked of an unadapted section throws', T, async () => {
  const { headersIn, headersOf } = await import(pathToFileURL(path.join(TEMPLATE, 'capabilities', 'headers.ts')).href);
  const t = { apiHeaders: (tenant) => ({ 'x-site': tenant, 'x-both': 'tenant' }) };
  assert.deepEqual(headersOf(t, { home: 'B', apiHeaders: { 'x-both': 'own', 'x-shard': '2' } }), { 'x-site': 'B', 'x-both': 'own', 'x-shard': '2' });
  assert.deepEqual(headersOf(undefined, { apiHeaders: { 'x-shard': '2' } }), { 'x-shard': '2' }, 'no home: no tenant needed');
  assert.throws(() => headersOf(undefined, { home: 'B' }), /CAPABILITY_NOT_ADAPTED: tenant/);
  assert.throws(() => headersIn(undefined, 'B'), /CAPABILITY_NOT_ADAPTED: tenant/, 'never a silent call in the default tenant');
  assert.deepEqual(headersIn({}, 'B'), {}, 'an adapted tenant that needs no header');
  assert.match(tmpl('capabilities/tenant.ts'), /from '\.\/headers'/);
});

test('the default signed-in check never takes a sign-in page for a signed-in one', T, async () => {
  const { formSignIn } = await import(pathToFileURL(path.join(TEMPLATE, 'capabilities', 'presets.ts')).href);
  let name;
  formSignIn().signedIn({ getByRole: (_r, o) => (name = o.name) });
  for (const yes of ['Sign out', 'Log out', 'Logout', 'sign out']) assert.match(yes, name, yes);
  for (const no of ['Create account', 'Sign in with work account', 'Account', 'Sign in']) assert.doesNotMatch(no, name, no);
});

test('the sweep removes each record with the login of the identity that made it, and searches by tag plus a delimiter', T, async () => {
  const { sweepKinds } = await import(pathToFileURL(path.join(TEMPLATE, 'capabilities', 'sweep.ts')).href);
  const removed = [];
  let searched;
  const kinds = {
    ticket: {
      remove: async (api, id) => { removed.push(`${api.who}:${id}`); return true; },
      tagged: async (api, tag) => { searched = `${api.who}:${tag}`; return []; },
    },
  };
  const apis = { default: { who: 'default' }, admin: { who: 'admin' } };
  const apiOf = async (who) => apis[who ?? 'default'];
  const made = [
    { kind: 'ticket', id: '1', run: 'r' },
    { kind: 'ticket', id: '2', run: 'r', identity: 'admin' },
    { kind: 'ticket', id: '3', run: 'r', identity: 'gone' },
  ];
  const r = await sweepKinds(apiOf, 'zz-e2e-x-12', made, kinds);
  assert.deepEqual(removed, ['default:1', 'admin:2']);
  assert.deepEqual(r.left.map((m) => m.id), ['3'], 'an identity with no saved login keeps its entries for a later sweep');
  assert.equal(searched, 'default:zz-e2e-x-12-', 'run 12 never matches run 123');
  // Recheck: an identity renamed away, a bad state file or an unadapted home makes apiOf throw; the entry is kept and
  // the sweep goes on, or every later teardown would fail on the same file.
  const warn = console.warn;
  console.warn = () => {};
  try {
    // Not async: `identity(who)` throws before any promise exists, as in the teardown's apiOf.
    const throwing = (who) => { if (who === 'renamed') throw new Error('unknown identity'); return Promise.resolve(apis[who ?? 'default']); };
    const r2 = await sweepKinds(throwing, 't', [{ kind: 'ticket', id: '4', run: 'r', identity: 'renamed' }, { kind: 'ticket', id: '5', run: 'r' }], kinds);
    assert.deepEqual(r2.left.map((m) => m.id), ['4']);
    assert.equal(r2.removed, 1);
  } finally {
    console.warn = warn;
  }
  assert.match(tmpl('fixtures/index.ts'), /identity: who/, 'data.record writes the identity');
});

test('a tenant header has one home, carried by each identity\'s api; a home needs the tenant adapted', T, () => {
  const t = tmpl('capabilities/tenant.ts');
  assert.match(t, /export function apiHeadersOf\(who: Identity\)/);
  assert.match(t, /CAPABILITY_NOT_ADAPTED: tenant/);
  const fx = tmpl('fixtures/index.ts');
  assert.equal((fx.match(/apiHeadersOf\(identity\(/g) ?? []).length, 2);
  assert.match(tmpl('setup/cleanup.teardown.ts'), /apiHeadersOf/);
  assert.match(tmpl('capabilities/navigate.ts'), /exact: true/);
});

test('generic traps live with the capability they belong to; the catalog keeps the project-specific ones', T, () => {
  const traps = fs.readFileSync(path.join(DIR, 'references', 'ui-traps.md'), 'utf8');
  for (const c of ['sign-in', 'tenant', 'records', 'lookup']) assert.ok(traps.includes(`docs/capabilities/${c}.md`), `ui-traps points to ${c}.md`);
  assert.match(tmpl('docs/capabilities/tenant.md'), /sessionStorage/);
  assert.match(tmpl('docs/capabilities/lookup.md'), /pinned id/);
  const skill = fs.readFileSync(path.join(DIR, 'SKILL.md'), 'utf8');
  assert.match(skill, /`adapter\/index\.ts`/);
  assert.match(skill, /only the traps specific to the project/);
});

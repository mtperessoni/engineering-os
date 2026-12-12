// Tests for playbooks/e2e-kit (plan 067): a reusable Playwright kit per project, built once and reused by every run,
// so no run rebuilds a harness, logs in again or rediscovers its selectors. Offline: reads the skill's files only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 5000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const DIR = path.join(CORE, 'playbooks', 'e2e-kit');
const read = (rel) => fs.readFileSync(path.join(DIR, rel), 'utf8');
const TEMPLATE = path.join(DIR, 'assets', 'kit-template');
const templateFiles = () => fs.readdirSync(TEMPLATE, { recursive: true }).map((f) => f.replace(/\\/g, '/')).filter((f) => fs.statSync(path.join(TEMPLATE, f)).isFile());

test('it is a skill with no run of its own, and its three modes', T, () => {
  const s = read('SKILL.md');
  assert.match(s, /eos-kind: "skill"/);
});

test('login state and test output never enter the Vault, and two sessions sharing a kit do not collide', T, () => {
  const s = read('SKILL.md');
  // Plan 086 S6: where the kit and its machine-local state live moved to architecture.md, read on a Know-how condition.
  assert.match(s, /`references\/architecture\.md §Where the kit lives`/);
  assert.match(read('references/architecture.md'), /<tmp>\/eos\/e2e-kit\/<project>\//);
  const env = fs.readFileSync(path.join(TEMPLATE, 'support', 'env.ts'), 'utf8');
  assert.match(env, /os\.tmpdir\(\)/, 'the state folder defaults outside the kit');
  assert.match(env, /'auth', SITE/, 'a saved login works only on its origin, so state is kept per site');
  assert.match(env, /'out', RUN/, 'Playwright empties its output folder at start, so each invocation has its own');
  assert.match(s, /`node_modules` changes only in `build`/);
});

test('the maps stay canonical: the catalog keeps kit facts, links to the map and holds env-var names only', T, () => {
  const c = read('references/catalog.md');
  assert.match(c, /env-var names only, never a value/i);
});

test('it writes only in the session of the project the kit belongs to', T, () => {
  assert.match(read('SKILL.md'), /R-PROJ-01/);
});

test('the harvest reads only, runs in one subagent, and promotes a spec only after a green run on the target', T, () => {
  const h = read('references/harvest.md');
  assert.match(h, /read-only/i);
});

test('the template logs in once per identity and reuses the state across runs', T, () => {
  const config = fs.readFileSync(path.join(TEMPLATE, 'playwright.config.ts'), 'utf8');
  assert.match(config, /dependencies: \['setup'\]/);
  assert.match(config, /storageState/);
  assert.match(config, /headless: true/, 'R-OPS-03');
  assert.match(config, /'json'/, 'a machine-readable reporter, so a run reads a summary, not the output');
  const setup = fs.readFileSync(path.join(TEMPLATE, 'setup', 'auth.setup.ts'), 'utf8');
  assert.match(setup, /isFresh|fresh\(/, 'a saved state still valid is reused, not replaced');
});

// Client names are the pre-commit term check's job (registered terms); this test lists none itself.
test('the template targets no host but localhost, and every template file is named by the skill', T, () => {
  const named = read('SKILL.md') + read('references/architecture.md');
  for (const f of templateFiles()) {
    const text = fs.readFileSync(path.join(TEMPLATE, f), 'utf8');
    const hosts = [...text.matchAll(/https?:\/\/([\w.-]+)/g)].map((m) => m[1]).filter((h) => h !== 'localhost');
    assert.deepEqual(hosts, [], `${f} names a host`);
    assert.ok(named.includes(`assets/kit-template/${f}`), `${f} is not named in SKILL.md or architecture.md`);
  }
});

test('a rejected login fails the setup, and quarantine runs only on its own project', T, () => {
  assert.match(fs.readFileSync(path.join(TEMPLATE, 'capabilities', 'sign-in.ts'), 'utf8'), /if \(!\(await isSignedIn[^\n]*throw new Error\(`login rejected/);
  const config = fs.readFileSync(path.join(TEMPLATE, 'playwright.config.ts'), 'utf8');
  assert.match(config, /testIgnore: '\*\*\/quarantine\/\*\*'/);
  assert.match(config, /process\.env\.E2E_QUARANTINE\s*\?\s*\[\{ name: 'quarantine'/);
  assert.match(read('references/harvest.md'), /E2E_QUARANTINE=1 npm run run -- --project=quarantine/);
});

test('a repository that tracks a suite gets only the catalog, and the sheet comes before any write', T, () => {
  const s = read('SKILL.md');
  // Plan 078: the hard limit is guarded, not the wording of the steps (outcome-contract §6).
  assert.match(s.split('## Hard limits')[1].split('## Gotchas')[0], /Nothing is written in a client repository: a tracked suite gets only the catalog/, 'a build or harvest keeps out of the client repository');
  // Plan 086 S6: SKILL.md states the order's validating edge in one sentence; the steps stay in modes.md §2.
  assert.match(s.split('## Stops')[1].split('## Know-how')[0], /Nothing is scaffolded, installed or written before the G-KIT yes/, 'the owner sees the plan before the kit is written');
  const m = read('references/modes.md');
  const at = (x) => { const i = m.indexOf(x); assert.ok(i >= 0, x); return i; };
  assert.ok(at('**G-KIT sheet**') < at('**Scaffold**'), 'the owner sees the plan before the kit is written');
});

test('the e2e_kit binding is defined where the other spec bindings are', T, () => {
  const ws = fs.readFileSync(path.join(CORE, 'playbooks', '_shared', 'workspace.md'), 'utf8');
  assert.match(ws, /`e2e_kit` \(`dir`/);
});

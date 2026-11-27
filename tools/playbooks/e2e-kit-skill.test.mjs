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
  assert.match(s, /no run folder, no ledger/);
  for (const mode of ['build', 'harvest', 'doctor']) assert.match(s, new RegExp('`' + mode + '`'), mode);
});

test('a repository that tracks a suite keeps it as the kit; otherwise the kit is a Vault folder of that project', T, () => {
  const s = read('SKILL.md');
  assert.match(s, /tracks a browser suite[^\n]*the kit is that suite/);
  assert.match(s, /projects\/<id>\/e2e-kit\//);
  assert.match(s, /its own local git repository/, 'a change to shared support has history and a revert');
});

test('login state and test output never enter the Vault, and two sessions sharing a kit do not collide', T, () => {
  const s = read('SKILL.md');
  assert.match(s, /<tmp>\/eos\/e2e-kit\/<project>\//);
  const env = fs.readFileSync(path.join(TEMPLATE, 'support', 'env.ts'), 'utf8');
  assert.match(env, /os\.tmpdir\(\)/, 'the state folder defaults outside the kit');
  assert.match(env, /'auth', SITE/, 'a saved login works only on its origin, so state is kept per site');
  assert.match(env, /'out', RUN/, 'Playwright empties its output folder at start, so each invocation has its own');
  assert.match(s, /`node_modules` changes only in `build`/);
});

test('the maps stay canonical: the catalog keeps kit facts, links to the map and holds env-var names only', T, () => {
  const c = read('references/catalog.md');
  assert.match(c, /env-var names only, never a value/i);
  assert.match(c, /environment\.md/);
  const tmpl = fs.readFileSync(path.join(TEMPLATE, 'catalog.md'), 'utf8');
  assert.doesNotMatch(tmpl, /^## (Identities|Environments)/m, 'identities and environments belong to environment.md');
});

test('a run writes only its own ticket specs; shared support changes through build and harvest, logged', T, () => {
  const s = read('SKILL.md');
  assert.match(s, /specs\/tickets\/<KEY>\//);
  assert.match(s, /harvest-log\.md/);
});

test('it writes only in the session of the project the kit belongs to', T, () => {
  assert.match(read('SKILL.md'), /R-PROJ-01/);
});

test('the harvest reads only, runs in one subagent, and promotes a spec only after a green run on the target', T, () => {
  const h = read('references/harvest.md');
  assert.match(h, /^Read when:/m);
  assert.match(h, /read-only/i);
  assert.match(h, /one subagent/);
  assert.match(h, /specs\/quarantine\//);
  assert.match(h, /passes once against the target/);
  assert.match(h, /source paths?/, 'each helper keeps where it came from');
});

test('the architecture is the researched standard, each practice with its source', T, () => {
  const a = read('references/architecture.md');
  assert.match(a, /^Read when:/m);
  for (const p of [/getByRole/, /storageState/, /test\.extend/, /mergeTests/, /--repeat-each/, /waitForTimeout/, /teardown/i]) assert.match(a, p, String(p));
  assert.ok((a.match(/https:\/\/playwright\.dev\//g) ?? []).length >= 8, 'practices cite the official docs');
  assert.match(a, /import no application code/i, 'one kit serves every tree and every environment');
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
  assert.match(read('references/harvest.md'), /E2E_QUARANTINE=1 npx playwright test --project=quarantine/);
});

test('a repository that tracks a suite gets only the catalog, and the sheet comes before any write', T, () => {
  const s = read('SKILL.md');
  assert.match(s, /tracks a suite, only steps 2, 3 and 9 run/);
  assert.match(s.split('## 3. Harvest')[1], /for a tracked suite only steps 2, 3 and 9/, 'a later harvest keeps out of the client repository too');
  assert.match(s, /For a tracked suite, this step also writes `projects\/<id>\/e2e-kit\/catalog\.md`/);
  const at = (x) => { const i = s.indexOf(x); assert.ok(i >= 0, x); return i; };
  assert.ok(at('**G-KIT sheet**') < at('**Scaffold**'), 'the owner sees the plan before the kit is written');
  assert.match(s, /"Done when:"/);
  assert.match(s, /On every exit[^\n]*run note/);
});

test('the e2e_kit binding is defined where the other spec bindings are', T, () => {
  const ws = fs.readFileSync(path.join(CORE, 'playbooks', '_shared', 'workspace.md'), 'utf8');
  assert.match(ws, /`e2e_kit` \(`dir`/);
});

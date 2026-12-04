// Plan 068 slice 11: what the first real kit, its audit and its real-ticket eval (2026-12-02) found missing in the
// template and the skill. Each test names the gap it closes; the project's own fixes live in that project's kit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const T = { timeout: 15000 };
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const DIR = path.join(ROOT, 'playbooks', 'e2e-kit');
const TEMPLATE = path.join(DIR, 'assets', 'kit-template');
const tmpl = (rel) => fs.readFileSync(path.join(TEMPLATE, rel), 'utf8');
const skill = (rel) => fs.readFileSync(path.join(DIR, rel), 'utf8');
const node = (args, opts = {}) => spawnSync(process.execPath, args, { encoding: 'utf8', windowsHide: true, ...opts });
const tmpKit = (prefix) => fs.mkdtempSync(path.join(os.tmpdir(), prefix));

test('a typed password never survives a failed sign-in: no trace of the setup, and a test that signed in keeps no trace', T, async () => {
  const config = tmpl('playwright.config.ts');
  assert.match(config, /name: 'setup'[^\n]*use: \{ trace: 'off' \}/, 'the setup project records no trace');
  assert.match(config, /'\.\/support\/scrub-reporter\.mjs'/, 'the scrub reporter runs on every invocation');
  const scrub = await import(pathToFileURL(path.join(TEMPLATE, 'support', 'scrub.mjs')).href);
  // A login annotation that is not `reused` means the test typed a password: its trace goes.
  const traces = [{ name: 'trace', path: '/out/a/trace.zip' }, { name: 'screenshot', path: '/out/a/shot.png' }];
  assert.deepEqual(scrub.tracesToDrop([{ type: 'login:qa', description: 'signed in' }], traces), ['/out/a/trace.zip']);
  assert.deepEqual(scrub.tracesToDrop([{ type: 'login', description: 'reused' }], traces), []);
  assert.deepEqual(scrub.tracesToDrop([], traces), []);
  // The text files a failed run leaves (error-context.md, the console log) are redacted in place.
  const dir = tmpKit('e2e-kit-scrub-');
  try {
    fs.writeFileSync(path.join(dir, 'error-context.md'), '- textbox "Password": s3cret-value\n');
    const changed = scrub.scrubDir(dir, scrub.secretsOf({ E2E_PASS: 's3cret-value', E2E_USER: 'someone' }, ['E2E_PASS']));
    assert.equal(changed.length, 1);
    assert.doesNotMatch(fs.readFileSync(path.join(dir, 'error-context.md'), 'utf8'), /s3cret-value/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the target defaults to the one the build sets, and the documented commands go through the runner', T, () => {
  assert.match(tmpl('support/env.ts'), /export const DEFAULT_TARGET = /);
  assert.match(tmpl('support/env.ts'), /BASE_URL = process\.env\.E2E_BASE_URL \?\? DEFAULT_TARGET/);
  const pkg = JSON.parse(tmpl('package.json'));
  for (const s of ['smoke', 'area', 'run']) assert.match(pkg.scripts[s], /^node scripts\/run\.mjs/, `npm run ${s} goes through the runner`);
  assert.match(pkg.scripts.brief, /node scripts\/brief\.mjs/);
  const run = tmpl('scripts/run.mjs');
  assert.match(run, /'utf8'/, 'the console log is UTF-8');
  assert.match(run, /scrubFile/, 'the console log is scrubbed');
  assert.match(run, /windowsHide: true/);
  assert.match(tmpl('README.md'), /DEFAULT_TARGET/);
});

function briefKit() {
  const kit = tmpKit('e2e-kit-brief-');
  fs.mkdirSync(path.join(kit, 'scripts'));
  fs.mkdirSync(path.join(kit, 'docs', 'recipes'), { recursive: true });
  fs.copyFileSync(path.join(TEMPLATE, 'scripts', 'brief.mjs'), path.join(kit, 'scripts', 'brief.mjs'));
  fs.writeFileSync(path.join(kit, 'identities.ts'), "export const IDENTITIES = [\n  { name: 'agent', role: 'Support agent. Sees every queue.', userEnv: 'A_USER', passEnv: 'A_PASS' },\n];\n");
  fs.writeFileSync(path.join(kit, 'docs', 'recipes', 'close-a-ticket.md'), '# Close a ticket\n\nGoal: close a ticket and see it under Closed.\n');
  const trap = (i) => `- \`@tickets\` trap ${i}: ${'a long explanation of a widget that cost a run time '.repeat(4)}end of trap ${i}.`;
  fs.writeFileSync(
    path.join(kit, 'catalog.md'),
    [
      '# Kit catalog: demo',
      '',
      '## Areas',
      '',
      '| Area tag | Screens and routes | Identities | Helper recipes | Product map | Regression specs | Page objects | Proved |',
      '|---|---|---|---|---|---|---|---|',
      '| `tickets` | `/tickets` | `agent` | `docs/recipes/close-a-ticket.md` | `area-tickets.md` | none | `app.tickets` | 2026-12-02 build |',
      '| `admin` | `/admin` | `agent` | none | `area-admin.md` | none | none | 2026-12-02 build |',
      '',
      '## Test data',
      '',
      '| Area | Where | What exists | What is missing | Helper that makes it | Proved |',
      '|---|---|---|---|---|---|',
      '| `tickets` | site A | open tickets | closed ones | `createTicket` | 2026-12-02 |',
      '| `admin` | site A | admin users | ADMIN-ROW-MARK | none | 2026-12-02 |',
      '',
      '## Locator traps',
      '',
      ...Array.from({ length: 40 }, (_, i) => trap(i)),
    ].join('\n'),
  );
  return kit;
}

test('brief prints one area within 3k characters from the kit\'s own files: its data rows only, whole trap lines only', T, () => {
  const kit = briefKit();
  try {
    const r = node([path.join(kit, 'scripts', 'brief.mjs'), 'tickets']);
    assert.equal(r.status, 0, r.stderr);
    const out = r.stdout;
    assert.ok(out.length <= 3000, `brief is ${out.length} characters`);
    assert.match(out, /\/tickets/);
    assert.match(out, /close a ticket and see it under Closed/, 'a recipe is shown by its goal');
    assert.match(out, /Support agent/, 'the identity is shown with its role');
    assert.match(out, /area-tickets\.md/, 'the product map is named');
    assert.match(out, /open tickets/);
    assert.doesNotMatch(out, /ADMIN-ROW-MARK/, 'another area\'s data row is not printed');
    for (const line of out.split('\n').filter((l) => /trap \d+:/.test(l))) assert.match(line, /end of trap \d+\.$/, `a trap line is cut: ${line.slice(-40)}`);
    assert.match(out, /more in catalog\.md/);
    const all = node([path.join(kit, 'scripts', 'brief.mjs'), 'all']);
    assert.equal(all.status, 0, all.stdout);
  } finally {
    fs.rmSync(kit, { recursive: true, force: true });
  }
});

test('how-to recipes are part of the kit: one shape, routed from the README, named in the catalog', T, () => {
  const recipes = tmpl('docs/recipes/README.md');
  assert.match(recipes, /^Read when:/m);
  for (const part of ['Goal:', 'Identity', 'Steps', 'Sync point', 'Cleanup', 'Traps']) assert.ok(recipes.includes(part), part);
  const readme = tmpl('README.md');
  assert.match(readme, /npm run brief -- <area>/, 'the brief is the first read');
  assert.match(readme, /docs\/recipes\/README\.md/);
  assert.match(tmpl('catalog.md'), /\| Area tag \| Screens and routes \| Identities \| Helper recipes \| Product map \|/);
  assert.match(tmpl('catalog.md'), /\| Area \| Where \| What exists \|/);
});

function lintKit(spec) {
  const kit = tmpKit('e2e-kit-lint-');
  fs.mkdirSync(path.join(kit, 'scripts'));
  fs.mkdirSync(path.join(kit, 'specs', 'tickets', 'K-1'), { recursive: true });
  fs.copyFileSync(path.join(TEMPLATE, 'scripts', 'check-kit.mjs'), path.join(kit, 'scripts', 'check-kit.mjs'));
  fs.copyFileSync(path.join(TEMPLATE, 'identities.ts'), path.join(kit, 'identities.ts'));
  fs.writeFileSync(path.join(kit, 'catalog.md'), '# Catalog\n');
  fs.writeFileSync(path.join(kit, 'specs', 'tickets', 'K-1', 'a.spec.ts'), spec);
  return kit;
}

test('check-kit refuses index locators, a spec that registers or uses an unknown identity, and a template placeholder left behind', T, () => {
  const bad = lintKit("IDENTITIES.push({ name: 'ghost' });\nconst o = await asIdentity('ghost');\nawait page.getByRole('row').nth(2).click();\n");
  try {
    fs.mkdirSync(path.join(bad, 'docs'));
    fs.writeFileSync(path.join(bad, 'docs', 'guide.md'), 'Read when: always.\n\nThe kit of {project}.\n');
    const r = node([path.join(bad, 'scripts', 'check-kit.mjs')]);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /a\.spec\.ts:3: index locator/);
    assert.match(r.stderr, /a\.spec\.ts:1: registers an identity/);
    assert.match(r.stderr, /a\.spec\.ts:2: unknown identity "ghost"/);
    assert.match(r.stderr, /docs[\\/]guide\.md:3: template placeholder \{project\}/);
  } finally {
    fs.rmSync(bad, { recursive: true, force: true });
  }
  const good = lintKit("const o = await asIdentity('default');\nawait page.getByRole('row', { name: /zz-e2e/ }).click();\n");
  try {
    const r = node([path.join(good, 'scripts', 'check-kit.mjs')]);
    assert.equal(r.status, 0, r.stderr);
  } finally {
    fs.rmSync(good, { recursive: true, force: true });
  }
});

test('an unknown identity fails at once, naming the file to add it to and the map it comes from', T, () => {
  assert.match(tmpl('identities.ts'), /no identity "\$\{name\}" in identities\.ts: add it from environment\.md/);
});

test('the setup proves the default identity landed in its home tenant before any spec runs', T, async () => {
  assert.match(tmpl('setup/auth.setup.ts'), /verifyHome\(/);
  const { homeMismatch } = await import(pathToFileURL(path.join(TEMPLATE, 'capabilities', 'headers.ts')).href);
  assert.equal(homeMismatch('qa', 'north', 'north'), undefined);
  assert.equal(homeMismatch('qa', undefined, 'north'), undefined, 'an identity with no home is not checked');
  assert.match(homeMismatch('qa', 'north', 'south'), /TENANT_MISMATCH: qa signed in to south, its home is north/);
  assert.match(homeMismatch('qa', 'north', undefined), /TENANT_MISMATCH: qa signed in to none/);
});

test('the API reaches each of the back end\'s GraphQL servers by name', T, () => {
  assert.match(tmpl('capabilities/types.ts'), /servers\?: Record<string, \{ graphqlPath: string; url\?: string \}>/);
  const api = tmpl('capabilities/api.ts');
  assert.match(api, /gql<T>\(query: string, variables\?: object, server\?: string\): Promise<T>/);
  assert.match(api, /UNKNOWN_SERVER/);
  assert.match(tmpl('docs/capabilities/api.md'), /servers/);
});

test('a select clicks the options the user sees, and the offscreen accessibility copy is a known trap', T, () => {
  const c = tmpl('pages/components.ts');
  assert.match(c, /static options: \(page: Page\) => Locator/);
  assert.match(c, /filter\(\{ visible: true \}\)/);
  assert.match(skill('references/ui-traps.md'), /offscreen/i);
});

test('a record kind with one active record per slot makes it in a free slot', T, () => {
  assert.match(tmpl('docs/capabilities/records.md'), /free slot/i);
  assert.match(tmpl('docs/capabilities/lookup.md'), /\{ free: true \}/);
  assert.match(tmpl('docs/test-data.md'), /free slot/i);
});

test('the harvest rewrites the candidates, measures flow coverage and ends with a behaviour spec per listed area', T, () => {
  const h = skill('references/harvest.md');
  assert.match(h, /## 5\. Coverage/);
  assert.match(h, /rewritten into `specs\/quarantine\/<area>\/`[^\n]*or named with its reason/);
  assert.match(h, /never only counted/);
  const s = skill('SKILL.md');
  const sheet = s.split('3. **G-KIT sheet**')[1].split('\n4. ')[0];
  assert.match(sheet, /flow coverage/);
  assert.match(sheet, /behaviour spec/);
  assert.match(s.split('6. **Fold**')[1].split('\n7. ')[0], /docs\/recipes\//);
});

test('the retro reads the traps the run reported and turns a repeated flow into a helper with its recipe', T, () => {
  const r = skill('references/retro.md');
  const two = r.split('## 2.')[1].split('## 3.')[0];
  assert.match(two, /trap and gap lines the run's report/);
  const three = r.split('## 3.')[1].split('## 4.')[0];
  assert.match(three, /a recipe in the kit's `docs\/recipes\/<action>\.md`/);
});

// 2026-12-04: no fixed order; the brief is a shortcut beside the recipes, traps and helpers a step loads as it needs them.
test('a run loads the kit brief, recipes and helpers as it needs them, and never registers an identity in a spec', T, () => {
  const s2 = fs.readFileSync(path.join(ROOT, 'playbooks', '_shared', 'ac-verify.md'), 'utf8').split('## 2.')[1].split('## 3.')[0];
  assert.match(s2, /npm run brief -- <area>/);
  assert.match(s2, /docs\/recipes\//);
  assert.match(s2, /never registers an identity/);
});

// Review round 1 of slice 11.

test('a sign-in that throws inside a test still drops its trace: the login annotation exists before the sign-in starts', T, () => {
  const f = tmpl('fixtures/index.ts');
  const body = f.slice(f.indexOf('asIdentity:'));
  const mark = body.indexOf('login:${name}');
  const sign = body.indexOf('ensureState(browser, name)');
  assert.ok(mark > 0 && sign > 0 && mark < sign, 'the annotation is pushed before ensureState runs');
});

test('the scrub finds every usual password variable name and the JSON-escaped form of a password', T, async () => {
  const scrub = await import(pathToFileURL(path.join(TEMPLATE, 'support', 'scrub.mjs')).href);
  const env = { E2E_PASS: 1, E2E_PASSWORD: 1, E2E_PASS_ADMIN: 1, QA_ADMIN_PWD: 1, E2E_PASSTHROUGH: 1, E2E_USER: 1, COMPASS_URL: 1 };
  assert.deepEqual(scrub.passwordEnvs(env).sort(), ['E2E_PASS', 'E2E_PASSWORD', 'E2E_PASS_ADMIN', 'QA_ADMIN_PWD']);
  // A flag or a number under such a name is no password: redacting it would break results.json.
  assert.deepEqual(scrub.secretsOf({ A_PASS: 'true', B_PASS: 'False', C_PASS: '12345', D_PASS: 's3cret!x' }, ['A_PASS', 'B_PASS', 'C_PASS', 'D_PASS']), ['s3cret!x']);
  assert.match(tmpl('docs/login-and-identities.md'), /PASS.*PWD|PWD.*PASS/, 'the naming rule the scrub relies on is documented');
  const dir = tmpKit('eos-scrub-json-');
  try {
    const secret = 'pa"ss\\word';
    const file = path.join(dir, 'results.json');
    fs.writeFileSync(file, JSON.stringify({ error: `filled ${secret}` }));
    assert.equal(scrub.scrubFile(file, [secret]), true);
    assert.ok(!fs.readFileSync(file, 'utf8').includes(JSON.stringify(secret).slice(1, -1)), 'the escaped form is gone');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the runner keeps Playwright\'s exit status and leaves no password in its log or its summary', T, () => {
  const kit = tmpKit('eos-run-');
  try {
    fs.mkdirSync(path.join(kit, 'scripts'));
    fs.mkdirSync(path.join(kit, 'support'));
    fs.mkdirSync(path.join(kit, 'node_modules', '@playwright', 'test'), { recursive: true });
    fs.copyFileSync(path.join(TEMPLATE, 'scripts', 'run.mjs'), path.join(kit, 'scripts', 'run.mjs'));
    fs.copyFileSync(path.join(TEMPLATE, 'support', 'scrub.mjs'), path.join(kit, 'support', 'scrub.mjs'));
    fs.writeFileSync(
      path.join(kit, 'node_modules', '@playwright', 'test', 'cli.js'),
      "console.log('  1) [specs] x.spec.ts:3 fails');\nconsole.log('    Error: typed ' + process.env.FAKE_PASSWORD);\nconsole.log('  1 failed');\nprocess.exit(3);\n",
    );
    const out = path.join(kit, 'out');
    const r = node([path.join(kit, 'scripts', 'run.mjs')], { env: { ...process.env, FAKE_PASSWORD: 'hunter22!', E2E_OUT: out } });
    assert.equal(r.status, 3, r.stderr);
    assert.match(r.stdout, /1 failed/);
    assert.ok(!r.stdout.includes('hunter22!'), 'the summary holds no password');
    const log = fs.readFileSync(path.join(out, 'console.log'), 'utf8');
    assert.ok(!log.includes('hunter22!') && log.includes('[redacted by e2e-kit]'), 'the log is redacted');
  } finally {
    fs.rmSync(kit, { recursive: true, force: true });
  }
});

test('brief takes an area tag written with or without its @', T, () => {
  const kit = briefKit();
  try {
    const file = path.join(kit, 'catalog.md');
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('| `tickets` | `/tickets`', '| `@tickets` | `/tickets`'));
    for (const arg of ['tickets', '@tickets']) {
      const r = node([path.join(kit, 'scripts', 'brief.mjs'), arg]);
      assert.equal(r.status, 0, r.stderr);
      assert.match(r.stdout, /trap 0:/, `the area's traps print for ${arg}`);
    }
  } finally {
    fs.rmSync(kit, { recursive: true, force: true });
  }
});

test('the home check waits for the page to show its tenant before it fails', T, () => {
  const v = tmpl('capabilities/tenant.ts');
  const body = v.slice(v.indexOf('export async function verifyHome'), v.indexOf('export type TenantCapability'));
  assert.match(body, /HOME_WAIT_MS|waitForTimeout|expect\.poll/, 'verifyHome reads the tenant again until it shows, within a bound');
});

test('every command the skill and the kit teach goes through the runner', T, () => {
  const files = [
    ...['SKILL.md', 'references/harvest.md', 'references/retro.md'].map((p) => path.join(DIR, p)),
    ...fs.readdirSync(path.join(TEMPLATE, 'docs'), { recursive: true }).filter((p) => p.endsWith('.md')).map((p) => path.join(TEMPLATE, 'docs', p)),
    path.join(ROOT, 'playbooks', '_shared', 'ac-verify.md'),
  ];
  for (const f of files) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /npx playwright test/, path.relative(ROOT, f));
});

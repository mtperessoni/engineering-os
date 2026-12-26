// Plan 104 S2: `check.mjs all` runs the quality gate's mechanical checks in one call, and `--only` reruns the failed ones.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const T = { timeout: 30000 };
const CLI = path.join(import.meta.dirname, 'check.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

function repoWith(ticket) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-pt-')); made.push(d);
  const git = (...a) => execFileSync('git', a, { cwd: d, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  git('init', '-q'); git('config', 'user.email', 'dev@example.org'); git('config', 'user.name', 'dev');
  fs.mkdirSync(path.join(d, 'src')); fs.writeFileSync(path.join(d, 'src', 'cart.js'), 'export const x = 1;\n');
  git('add', '.'); git('commit', '-q', '-m', 'init');
  const sha = git('rev-parse', 'HEAD').trim().slice(0, 12);
  fs.writeFileSync(path.join(d, 'ticket.md'), ticket(sha));
  return d;
}
const run = (d, ...args) => spawnSync(process.execPath, [CLI, 'all', d, ...args], { encoding: 'utf8', windowsHide: true });

const good = (sha) => `# Cart keeps its rows after a reload\n\nshop@${sha}\n\n## Acceptance criteria\n\nAC-1: a member at /cart with two rows -> both rows show after a reload. Proof: e2e\n\nSee \`src/cart.js\`.\n\n## Open questions\n\n- [assumed: none] nothing open\n`;

test('all runs every mechanical check in one call and passes a good draft', T, () => {
  const r = run(repoWith(good));
  assert.equal(r.status, 0, r.stdout + r.stderr);
  for (const c of ['stamp', 'pointers', 'acs', 'openq', 'words']) assert.match(r.stdout, new RegExp(`^PASS ${c}$`, 'm'));
  assert.doesNotMatch(r.stdout, /PASS repro/, 'no Reproduction section: repro is not run');
  assert.match(r.stdout, /all: 5 of 5 passed/);
});

test('all reports every failure at once and names the --only rerun; --only runs just those', T, () => {
  const d = repoWith((sha) => good(sha).replace('src/cart.js', 'src/gone.js').replace('AC-1: a member', 'AC-2: a member'));
  const r = run(d);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /^FAIL pointers$/m);
  assert.match(r.stdout, /^FAIL acs$/m);
  assert.match(r.stdout, /^PASS stamp$/m, 'the checks after a failure still run');
  assert.match(r.stdout, /all: 2 of 5 failed \(pointers, acs\); after fixing, rerun with --only pointers,acs/);
  const again = run(d, '--only', 'acs');
  assert.equal(again.status, 1);
  assert.doesNotMatch(again.stdout, /pointers|stamp/);
  assert.match(again.stdout, /all: 1 of 1 failed \(acs\)/);
});

test('a single check keeps its own exit code and output', T, () => {
  const d = repoWith(good);
  const r = spawnSync(process.execPath, [CLI, 'stamp', d], { encoding: 'utf8', windowsHide: true });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^PASS stamp$/m);
});

test('--only refuses the checks all never runs, so a recheck cannot skip into a non-mechanical one', T, () => {
  const d = repoWith(good);
  for (const c of ['clean', 'mentions', 'sections']) {
    const r = run(d, '--only', c);
    assert.equal(r.status, 2, `${c}: ${r.stdout}${r.stderr}`);
  }
});

// The pointers and words checks once knew five extensions only, so an invented .ts or .cs path passed (audit, 2026-12-25).
let sources;
function sourceRepo(line) {
  sources ??= makeSources();
  fs.writeFileSync(path.join(sources, 'ticket.md'), `# A ticket\n\n${line}\n`);
  return sources;
}
function makeSources() {
  const d = repoWith(good);
  const git = (...a) => execFileSync('git', a, { cwd: d, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  for (const [f, text] of [['src/cart.ts', 'export const total = 1;\n'], ['src/data.json', '{}\n'], ['app/[id]/page.tsx', 'export default 1;\n'],
    ['Acme.Api/Cart.cs', 'class Cart {}\n'], ['.github/workflows/ci.yml', 'on: push\n'], ['a/index.ts', '1;\n'], ['b/index.ts', '2;\n'], ['src/relatório.ts', '1;\n'], ['src/my file.ts', '1;\n'], ['src/router.go', '1\n'],
    ['app/[locale]/home.tsx', '1;\n'], ['bin/run', '1\n']]) {
    fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), text);
  }
  git('add', 'src', 'app', 'Acme.Api', '.github', 'a', 'b', 'bin'); git('commit', '-q', '-m', 'sources');
  return d;
}
const single = (check, d, ...args) => spawnSync(process.execPath, [CLI, check, d, ...args], { encoding: 'utf8', windowsHide: true });

test('pointers fails a path that does not exist, whatever its source file type', T, () => {
  const lines = ['`src/ghost.ts:nothing`', '`src/Gone.cs`', 'src/ghost.tsx', '`lib/ghost.py:12`', '`Ghost.cs`', '`./src/ghost.vue`', '`/src/ghost.go`',
    '`app/[id]/ghost.tsx`', '[the cart](src/ghost.kt)', '`src/ghost.unknownext`', '`src/cart.ts:noSuchSymbol`', '`src/cart.ts:99`', '`index.ts`'];
  for (const line of lines) {
    const r = single('pointers', sourceRepo(line));
    assert.equal(r.status, 1, `${line}: ${r.stdout}${r.stderr}`);
  }
});

test('pointers verifies a path that exists, whatever its source file type', T, () => {
  const paths = ['`src/cart.ts:total`', '`src/cart.ts:1`', '`./src/data.json`', '`app/[id]/page.tsx`', '`Acme.Api/Cart.cs:Cart`', '`.github/workflows/ci.yml`',
    '[the cart](Cart.cs)', 'src/cart.js.'];
  const r = single('pointers', sourceRepo(paths.join('\n')), '--min', String(paths.length));
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('pointers takes no prose, version, URL or domain for a path', T, () => {
  const prose = ['e.g. the cart, i.e. rows; e.g./i.e. and and/or, at 5 p.m. or a.m./p.m.', 'Version 1.2.3, v2.0.1-beta.1, 2.x and 8.0/9.0.',
    'https://example.com/src/ghost.ts and http://localhost:3000/assets/app.js', 'example.com, app.acme.io/invoices/list.html, github.com/o/r/blob/main/src/ghost.ts',
    'mail dev@example.cs', 'Node.js and Next.js, ASP.NET, Newtonsoft.Json', '`user.records.create` reads `process.env` and `this.props`',
    'the download is invoices.csv', 'every `*.spec.ts` and `src/**/*.ts`', 'the route /api/users.json'];
  for (const line of prose) {
    const r = single('pointers', sourceRepo(line));
    assert.equal(r.status, 0, `${line}: ${r.stdout}${r.stderr}`);
    assert.doesNotMatch(r.stdout, /^  checked/m, line);
  }
});

test('words leaves out a pointer line of any source file type and counts prose', T, () => {
  const count = (line) => Number(/(\d+) body words/.exec(single('words', sourceRepo(line)).stdout)[1]);
  for (const line of ['- `src/cart.ts:total` the entry point', '- `Acme.Api/Cart.cs` the model', '- `src/ghost.py` one two']) assert.equal(count(line), 0, line);
  assert.equal(count('- Node.js reads two rows'), 4);
  assert.equal(count('- example.com is down'), 3);
});

// Review of the change above, 2026-12-26: one line per case it named.
test('pointers reads a path in bold or italics, and a glob stays a glob', T, () => {
  for (const line of ['**src/ghost.js** is the entry', '*src/ghost.mjs*', '**src/ghost.ts**', '_src/ghost.js_', '***src/ghost.cs:x***', '**The entry: src/ghost.ts**']) {
    assert.equal(single('pointers', sourceRepo(line)).status, 1, line);
  }
  for (const line of ['**src/cart.ts** is the entry', '*src/cart.ts*', '_src/cart.ts_']) {
    const r = single('pointers', sourceRepo(line), '--min', '1');
    assert.equal(r.status, 0, line + r.stdout);
  }
  for (const line of ['*.spec.ts, *.test.ts', '*Controller.cs and *Service.cs']) assert.equal(single('pointers', sourceRepo(line)).status, 0, line);
});

test('pointers reads accents, a space inside backticks and Windows separators whole', T, () => {
  const ok = ['src/relatório.ts', '`src/my file.ts`', '`src\\cart.ts`', '`bin/run data.json`'];
  const r = single('pointers', sourceRepo(ok.join('\n')), '--min', String(ok.length));
  assert.equal(r.status, 0, r.stdout + r.stderr);
  for (const [line, whole] of [['src/relatórios.ts', 'src/relatórios.ts'], ['`src/my cart.ts`', 'src/my cart.ts'], ['`src\\ghost\\cart.ts`', 'src/ghost/cart.ts']]) {
    const f = single('pointers', sourceRepo(line));
    assert.equal(f.status, 1, line + f.stdout);
    assert.ok(f.stdout.includes(`${whole}: no such file`), f.stdout);
  }
});

test('pointers takes no call and no product name for a path', T, () => {
  for (const line of ['`history.go(-1)` goes back', '`Router.go` moves', 'Node.js, node.js and Nest.js', 'React/Node.js', 'Next.js/React']) {
    const r = single('pointers', sourceRepo(line));
    assert.equal(r.status, 0, line + r.stdout);
    assert.doesNotMatch(r.stdout, /^  checked/m, line);
  }
  assert.equal(single('pointers', sourceRepo('`src/node.js`')).status, 1, 'a folder of the repository makes it a path');
  assert.equal(single('pointers', sourceRepo('`src/ghost.go`')).status, 1);
});

test('pointers resolves an alias or a route folder by suffix, and never passes one in silence', T, () => {
  for (const line of ['`@/cart.ts:total`', '`~/cart.ts`', '`[locale]/home.tsx`']) {
    const r = single('pointers', sourceRepo(line), '--min', '1');
    assert.equal(r.status, 0, line + r.stdout);
  }
  for (const line of ['`@/components/Ghost.tsx`', '`~/components/Ghost.tsx`', '`[locale]/ghost.tsx`']) assert.equal(single('pointers', sourceRepo(line)).status, 1, line);
  for (const line of ['`@/index.ts`', '`@scope/pkg/main.ts`', '`C:\\work\\shop\\src\\cart.ts`', '`~/.config/tool.toml`']) {
    const r = single('pointers', sourceRepo(line));
    assert.equal(r.status, 0, line + r.stdout);
    assert.match(r.stdout, /^  not checked/m, line);
  }
});

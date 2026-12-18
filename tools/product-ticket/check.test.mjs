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

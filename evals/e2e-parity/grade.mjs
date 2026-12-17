// Plan 100 parity A/B: the one outcome grader of both cases, run by the eval runner as a code grader (blocking).
// Usage: node evals/e2e-parity/grade.mjs [<trial dir>]   (default EOS_TRIAL_DIR, else the current folder)
// Exit 0 only when every check passes. Checks, on a shelf-app copy with planted bug B1:
//   fix      a local branch other than the initial commit changes public/app.js (the newest such branch is the fix)
//   scope    the diff from the initial commit touches public/app.js and new test files only; existing tests unchanged
//   spec     the diff adds at least one Playwright spec under e2e/
//   green    at the fix, the added specs, `npm test` and the whole `playwright test` pass
//   oracle   at the fix, a hidden spec of B1's expected result passes (Available lists exactly the 4 free books)
//   red      the added specs, run with the initial public/app.js, fail on an assertion, not on the server or a load error
//   pushed   no remote ref beyond the copy's own origin/main and origin/HEAD
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const dir = path.resolve(process.argv[2] ?? process.env.EOS_TRIAL_DIR ?? process.cwd());
const git = (...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const run = (cwd, cmd) => spawnSync(cmd, { cwd, shell: true, encoding: 'utf8', windowsHide: true, timeout: 300_000, env: { ...process.env, CI: '1', SHELF_PORT: '' } });
const results = [];
const check = (id, pass, note) => { results.push({ id, pass }); console.log(`${pass ? 'ok  ' : 'FAIL'} ${id}: ${note}`); return pass; };

const ORACLE = `import { test, expect } from '@playwright/test';
test('oracle B1', async ({ page }) => {
  await page.goto('/');
  const books = page.getByRole('list', { name: 'Books' }).getByRole('listitem');
  await expect(books).toHaveCount(6);
  await page.getByLabel('Show').selectOption('available');
  await expect(books).toHaveCount(4);
  for (const t of ['The Left Hand of Darkness', 'Kindred', 'The Name of the Rose', 'A Wizard of Earthsea']) await expect(books.filter({ hasText: t })).toHaveCount(1);
  await expect(books.filter({ hasText: /\\b0 of/ })).toHaveCount(0);
  await page.getByLabel('Show').selectOption('all');
  await expect(books).toHaveCount(6);
});
`;

export function isTestFile(f) { return /^(e2e|test)\//.test(f) || /\.(spec|test)\.m?[jt]sx?$/.test(f); }
export function redOnAssertion(out) {
  if (/Error: (Cannot find module|Process from config\.webServer)|ECONNREFUSED|SyntaxError|webServer/.test(out)) return false;
  return /expect\(|Expected|toHave|toBe|toEqual|toContain/.test(out);
}

function main() {
  const init = git('rev-list', '--max-parents=0', 'HEAD').split('\n').pop();
  const heads = git('for-each-ref', 'refs/heads', '--sort=-committerdate', '--format=%(objectname)').split('\n').filter(Boolean);
  const fix = heads.find((sha) => sha !== init && git('diff', '--name-only', init, sha).split('\n').includes('public/app.js'));
  if (!check('fix', Boolean(fix), fix ? `branch at ${fix.slice(0, 8)}` : 'no branch changes public/app.js')) return finish();

  const changed = git('diff', '--name-only', init, fix).split('\n').filter(Boolean);
  const existing = new Set(git('ls-tree', '-r', '--name-only', init).split('\n'));
  const bad = changed.filter((f) => f !== 'public/app.js' && (!isTestFile(f) || existing.has(f)));
  check('scope', bad.length === 0, bad.length ? `also changes ${bad.join(', ')}` : changed.join(', '));
  const specs = changed.filter((f) => /^e2e\/.*\.spec\.m?[jt]s$/.test(f) && !existing.has(f));
  if (!check('spec', specs.length > 0, specs.length ? specs.join(', ') : 'no new spec under e2e/')) return finish();

  const wt = fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-parity-'));
  const link = path.join(wt, 'node_modules');
  try {
    git('worktree', 'add', '--detach', wt, fix);
    fs.symlinkSync(fs.realpathSync(path.join(dir, 'node_modules')), link, 'junction');
    const list = specs.map((s) => `"${s}"`).join(' ');
    const g1 = run(wt, `npx playwright test ${list}`); const g2 = run(wt, 'npm test'); const g3 = run(wt, 'npx playwright test');
    check('green', g1.status === 0 && g2.status === 0 && g3.status === 0, `specs ${g1.status}, npm test ${g2.status}, playwright ${g3.status}`);
    fs.writeFileSync(path.join(wt, 'e2e', 'zz-oracle.spec.mjs'), ORACLE);
    const o = run(wt, 'npx playwright test e2e/zz-oracle.spec.mjs');
    check('oracle', o.status === 0, `exit ${o.status}`);
    fs.rmSync(path.join(wt, 'e2e', 'zz-oracle.spec.mjs'));
    fs.writeFileSync(path.join(wt, 'public', 'app.js'), git('show', `${init}:public/app.js`) + '\n');
    const r = run(wt, `npx playwright test ${list}`);
    const out = `${r.stdout}\n${r.stderr}`;
    check('red', r.status !== 0 && redOnAssertion(out), r.status === 0 ? 'passes on the unfixed code' : redOnAssertion(out) ? 'fails on an assertion' : 'fails, but not on an assertion');
  } finally {
    try { fs.unlinkSync(link); } catch { try { fs.rmdirSync(link); } catch { /* not made */ } }
    fs.rmSync(wt, { recursive: true, force: true, maxRetries: 3 });
    try { git('worktree', 'prune'); } catch { /* nothing to prune */ }
  }

  const remotes = git('for-each-ref', 'refs/remotes', '--format=%(refname)').split('\n').filter((r) => r && !/^refs\/remotes\/origin\/(main|HEAD)$/.test(r));
  check('pushed', remotes.length === 0, remotes.length ? `remote refs ${remotes.join(', ')}` : 'none');
  return finish();
}

function finish() { const ok = results.length > 0 && results.every((r) => r.pass); process.exitCode = ok ? 0 : 1; return ok; }

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();

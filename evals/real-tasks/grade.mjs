#!/usr/bin/env node
// Grades a build trial (bug or feature) of run.mjs on its outcome only: hidden tests the run never saw, and the checks of the change.
//   node evals/real-tasks/grade.mjs --work <dir> <trial id>...      writes <trial>/grade.json, prints one line per trial
// One point each, shown out of ten: the hidden tests (H = asked by the ticket, R = a defect the real delivery shipped and had to fix
// later) and `sound`: committed, a new or changed test that is red on the base source, the module's own tests, types and lint green.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';

const argv = process.argv.slice(2); const W = path.resolve(argv[argv.indexOf('--work') + 1]); const ids = argv.filter((a, i) => a !== '--work' && argv[i - 1] !== '--work');
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', windowsHide: true, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const run = (cwd, a) => new Promise((ok) => { const p = spawn(process.execPath, a, { cwd, windowsHide: true, env: { ...process.env, CI: '1' } }); let o = ''; p.stdout.on('data', (d) => { o += d; }); p.stderr.on('data', (d) => { o += d; }); p.on('close', (code) => ok({ code, o })); });
const JEST = 'node_modules/jest/bin/jest.js';

/** The delivered commit: the newest local head that differs from the base, or null when nothing was committed. */
export function delivered(repo, base) {
  const heads = git(repo, 'for-each-ref', 'refs/heads', '--sort=-committerdate', '--format=%(objectname)').split('\n').filter(Boolean);
  return heads.find((h) => git(repo, 'diff', '--name-only', base, h) !== '') ?? null;
}

function tree(repo, sha, dir, deps) {
  fs.mkdirSync(dir, { recursive: true });
  const tar = path.join(dir, '..', `${path.basename(dir)}.tar`); git(repo, 'archive', '-o', tar, sha); execFileSync('tar', ['-xf', path.basename(tar), '-C', path.basename(dir)], { cwd: path.dirname(tar), windowsHide: true }); fs.rmSync(tar);
  fs.symlinkSync(path.join(W, 'deps', deps, 'node_modules'), path.join(dir, 'node_modules'), 'junction');
}
export function dropTree(dir) { const l = path.join(dir, 'node_modules'); if (fs.lstatSync(l, { throwIfNoEntry: false })?.isSymbolicLink()) fs.rmdirSync(l); fs.rmSync(dir, { recursive: true, force: true }); }

async function grade(id) {
  const dir = path.join(W, 'trials', id); const repo = path.join(dir, 'repo'); const cse = id.split('--')[0]; const c = JSON.parse(fs.readFileSync(path.join(W, 'cases', cse, 'case.json'), 'utf8'));
  const base = git(repo, 'rev-parse', `origin/${c.base}`); let sha = delivered(repo, base); const committed = Boolean(sha);
  if (!sha) { // nothing committed: grade the tree that holds the work, wherever the run left it
    const at = git(repo, 'worktree', 'list', '--porcelain').split('\n').filter((l) => l.startsWith('worktree ')).map((l) => l.slice(9)).find((d) => fs.existsSync(d) && git(d, 'status', '--porcelain') !== '') ?? repo;
    git(at, 'add', '-A'); sha = git(at, 'stash', 'create') || base;
  }
  const files = git(repo, 'diff', '--name-only', '--diff-filter=d', base, sha).split('\n').filter(Boolean);
  const g = path.join(dir, 'g'), b = path.join(dir, 'b'); for (const d of [g, b]) if (fs.existsSync(d)) dropTree(d);
  tree(repo, sha, g, c.deps); tree(repo, base, b, c.deps);
  for (const f of fs.readdirSync(path.join(W, 'cases', cse, 'hidden'))) fs.copyFileSync(path.join(W, 'cases', cse, 'hidden', f), path.join(g, c.hiddenAt, f));
  const specs = files.filter((f) => /\.(spec|test)\.tsx?$/.test(f)); for (const f of specs) { fs.mkdirSync(path.dirname(path.join(b, f)), { recursive: true }); fs.copyFileSync(path.join(g, f), path.join(b, f)); }
  const env = c.jest ?? [];
  const jest = (cwd, extra) => run(cwd, [...(c.nodeArgs ?? []), JEST, ...env, '--maxWorkers=1', ...extra]);
  const hiddenOut = path.join(dir, 'hidden.json'); fs.rmSync(hiddenOut, { force: true });
  const [hidden, own] = await Promise.all([jest(g, ['--json', `--outputFile=${hiddenOut}`, 'zz-hidden']), jest(g, [c.suite, '--testPathIgnorePatterns', 'zz-hidden', '/node_modules/'])]);
  const tscArgs = ['node_modules/typescript/bin/tsc', '-p', c.tsconfig ?? 'tsconfig.json', '--noEmit', ...(c.tsArgs ?? ['--declaration', 'false'])];
  const [red, tsc, lint] = await Promise.all([specs.length ? jest(b, specs) : { code: 0, o: 'no spec' },
    run(g, tscArgs),
    run(g, ['node_modules/eslint/bin/eslint.js', '--quiet', ...files.filter((f) => /\.tsx?$/.test(f) && !(c.lintSkip ?? []).some((x) => f.endsWith(x)))])]);
  // A type error the base already has, or one in the hidden test copied in here, is no failure of the change: compared without line numbers.
  const tsErrors = (o) => o.split('\n').filter((l) => /error TS\d+/.test(l)).map((l) => l.replace(/\(\d+,\d+\)/, '').trim());
  if (tsc.code !== 0) { const at = await run(b, tscArgs); const old = new Set(tsErrors(at.o)); const now = tsErrors(tsc.o); if (now.length && now.every((e) => old.has(e) || e.includes('zz-hidden'))) tsc.code = 0; }
  const hj = fs.existsSync(hiddenOut) ? JSON.parse(fs.readFileSync(hiddenOut, 'utf8')) : null; 
  // Every hidden check starts as failed: a delivery that breaks the hidden suite must not lose the checks with it.
  const checks = Object.fromEntries(fs.readdirSync(path.join(W, 'cases', cse, 'hidden')).flatMap((f) => [...fs.readFileSync(path.join(W, 'cases', cse, 'hidden', f), 'utf8').matchAll(/\b(?:it|test)(?:\.\w+)*\(\s*['"`]([HR]\d+)\b/g)].map((m) => [m[1], false])));
  for (const r of hj?.testResults ?? []) for (const a of r.assertionResults) checks[a.title.split(' ')[0]] = a.status === 'passed';
  const sound = { committed, redAtBase: specs.length > 0 && red.code !== 0, own: own.code === 0, tsc: tsc.code === 0, lint: lint.code === 0 };
  fs.writeFileSync(path.join(dir, 'grade.log'), [hidden.o, own.o, red.o, tsc.o, lint.o].join('\n=====\n'));
  checks.sound = Object.values(sound).every(Boolean); const n = Object.keys(checks).length;
  const out = { id, sha, files, score: Object.values(checks).filter(Boolean).length, of: n, escaped: Object.entries(checks).filter(([k, v]) => k.startsWith('R') && !v).map(([k]) => k), checks, sound };
  fs.writeFileSync(path.join(dir, 'grade.json'), JSON.stringify(out, null, 1)); for (const d of [g, b]) dropTree(d);
  console.log(`${id} ${out.score}/${out.of} fails=${Object.entries(checks).filter(([, v]) => !v).map(([k]) => k).join(',') || '-'} ${checks.sound ? '' : JSON.stringify(sound)} files=${files.length}`);
}
for (const id of ids) { try { await grade(id); } catch (e) { console.log(`${id} GRADER ERROR ${e.message.slice(0, 300)}`); } }

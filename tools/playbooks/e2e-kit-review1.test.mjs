// Plan 079 slice 2, review round 1: each finding has the test that failed before its fix. Offline: temp dirs, fake git
// repositories and a fake local server made here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { closeWorktree, openWorktree } from './kit-retro-clone.mjs';

const T = { timeout: 90000 };
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const DIR = path.join(ROOT, 'playbooks', 'e2e-kit');
const TEMPLATE = path.join(DIR, 'assets', 'kit-template');
const node = (args, opts = {}) => spawnSync(process.execPath, args, { encoding: 'utf8', windowsHide: true, ...opts });
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const rm = (d) => fs.rmSync(d, { recursive: true, force: true });
const put = (kit, rel, text) => {
  fs.mkdirSync(path.dirname(path.join(kit, rel)), { recursive: true });
  fs.writeFileSync(path.join(kit, rel), text);
};
const git = (cwd, ...a) => spawnSync('git', ['-C', cwd, ...a], { encoding: 'utf8', windowsHide: true });
const initRepo = (repo) => {
  git(repo, 'init', '-q', '-b', 'main');
  for (const [k, v] of [['user.name', 't'], ['user.email', 't@example.com'], ['core.autocrlf', 'false']]) git(repo, 'config', k, v);
};
const tpl = (f) => fs.readFileSync(path.join(TEMPLATE, f), 'utf8');
const SCRIPTS = ['brief.mjs', 'areas-lib.mjs', 'catalog.mjs', 'check-kit.mjs', 'migrate-catalog.mjs', 'learn.mjs'];
const kitWith = (prefix, scripts = SCRIPTS) => {
  const kit = tmp(prefix);
  for (const f of scripts) put(kit, `scripts/${f}`, tpl(`scripts/${f}`));
  return kit;
};
const NOW = '2026-12-10';
const run = (kit, script, ...args) => node([path.join(kit, 'scripts', script), ...args]);

// ---- 4. PID reuse ---------------------------------------------------------------------------------------------------

const freePort = () => new Promise((resolve) => {
  const s = net.createServer().listen(0, '127.0.0.1', () => {
    const { port } = s.address();
    s.close(() => resolve(port));
  });
});
const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

test('stack records each process\'s identity and never signals a PID whose identity differs (a PID reused after a reboot)', T, async () => {
  const kit = kitWith('e2e-kit-pid-', ['stack.mjs']);
  const state = path.join(kit, 'state');
  const port = await freePort();
  put(kit, 'server.cjs', "require('http').createServer((q, r) => r.end('ok')).listen(Number(process.env.FAKE_PORT), '127.0.0.1');");
  put(kit, 'stack.config.json', JSON.stringify({ processes: [{ name: 'fake', command: process.execPath, args: ['server.cjs'], port, ready: `http://127.0.0.1:${port}/`, env: { FAKE_PORT: String(port) } }] }));
  const stack = (cmd) => node([path.join(kit, 'scripts', 'stack.mjs'), cmd], { env: { ...process.env, E2E_STATE_DIR: state } });
  const stranger = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore', windowsHide: true });
  let ownPid;
  try {
    assert.equal(stack('up').status, 0);
    const rec = JSON.parse(fs.readFileSync(path.join(state, 'stack.json'), 'utf8')).processes[0];
    ownPid = rec.pid;
    assert.ok(typeof rec.identity === 'string' && rec.identity.length > 0, 'the identity of the process is recorded');
    assert.match(stack('status').stdout, /fake: running/);
    assert.equal(stack('down').status, 0);
    assert.ok(!alive(ownPid), 'the verified process is stopped');
    // A state file whose PID now belongs to another process: not running, never signalled, the record dropped.
    fs.writeFileSync(path.join(state, 'stack.json'), JSON.stringify({ processes: [{ name: 'fake', pid: stranger.pid, identity: 'the-original-process' }] }));
    const status = stack('status');
    assert.equal(status.status, 1);
    assert.match(status.stdout, /fake: stopped/);
    const down = stack('down');
    assert.equal(down.status, 1, 'a live PID it cannot confirm is reported, not forgotten');
    assert.match(down.stdout, /fake: pid \d+ is not the recorded process; not signalled/);
    assert.ok(alive(stranger.pid), 'the unverified PID is never killed');
    assert.ok(fs.existsSync(path.join(state, 'stack.json')), 'its record is kept');
    // A record with no identity (written before the check existed) is unverified too.
    fs.writeFileSync(path.join(state, 'stack.json'), JSON.stringify({ processes: [{ name: 'fake', pid: stranger.pid }] }));
    assert.equal(stack('down').status, 1);
    assert.ok(alive(stranger.pid));
    // The owner can give such a record up explicitly; the process is still not signalled.
    const forget = node([path.join(kit, 'scripts', 'stack.mjs'), 'down', '--forget-unverified'], { env: { ...process.env, E2E_STATE_DIR: state } });
    assert.equal(forget.status, 0);
    assert.ok(!fs.existsSync(path.join(state, 'stack.json')));
    assert.ok(alive(stranger.pid));
  } finally {
    stranger.kill();
    if (ownPid && alive(ownPid)) process.kill(ownPid);
    rm(kit);
  }
});

test('stack up keeps a record it cannot confirm and refuses to start a second copy, naming the PID', T, () => {
  const kit = kitWith('e2e-kit-dup-', ['stack.mjs']);
  const state = path.join(kit, 'state');
  const marker = path.join(kit, 'second-copy-started');
  const stranger = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore', windowsHide: true });
  try {
    put(kit, 'stack.config.json', JSON.stringify({ processes: [{ name: 'fake', command: process.execPath, args: ['-e', `require('fs').writeFileSync(${JSON.stringify(marker)}, 'x')`] }] }));
    fs.mkdirSync(state, { recursive: true });
    const record = JSON.stringify({ processes: [{ name: 'fake', pid: stranger.pid, identity: 'the-original-process' }] });
    fs.writeFileSync(path.join(state, 'stack.json'), record);
    const r = node([path.join(kit, 'scripts', 'stack.mjs'), 'up'], { env: { ...process.env, E2E_STATE_DIR: state } });
    assert.equal(r.status, 1);
    assert.match(r.stderr, new RegExp(`fake: pid ${stranger.pid} is recorded as running but its identity cannot be confirmed; not starting a second copy`));
    assert.ok(!fs.existsSync(marker), 'no second copy was started');
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(state, 'stack.json'), 'utf8')), JSON.parse(record), 'the record is kept as it was');
    assert.ok(alive(stranger.pid), 'and the PID is not signalled');
  } finally {
    stranger.kill();
    rm(kit);
  }
});

test('stack looks the identities of all recorded PIDs up in one call, not one process per PID', T, () => {
  const kit = kitWith('e2e-kit-batch-', ['stack.mjs']);
  const state = path.join(kit, 'state');
  const strangers = [0, 1, 2].map(() => spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore', windowsHide: true }));
  try {
    put(kit, 'stack.config.json', JSON.stringify({ processes: ['a', 'b', 'c'].map((name) => ({ name, command: process.execPath })) }));
    fs.mkdirSync(state, { recursive: true });
    fs.writeFileSync(path.join(state, 'stack.json'), JSON.stringify({ processes: ['a', 'b', 'c'].map((name, i) => ({ name, pid: strangers[i].pid, identity: 'x' })) }));
    const log = path.join(kit, 'lookups.log');
    const r = node([path.join(kit, 'scripts', 'stack.mjs'), 'status'], { env: { ...process.env, E2E_STATE_DIR: state, E2E_STACK_LOG_LOOKUPS: log } });
    assert.equal(r.status, 1);
    assert.match(r.stdout, /a: stopped[\s\S]*b: stopped[\s\S]*c: stopped/);
    assert.deepEqual(fs.readFileSync(log, 'utf8').trim().split('\n'), ['lookup 3 pid(s)']);
  } finally {
    for (const s of strangers) s.kill();
    rm(kit);
  }
});

// ---- 3. brief --from-diff -------------------------------------------------------------------------------------------

const AREA = (tag, glob) => `# Area: ${tag}\n\n## Routes\n- \`/${tag}\`\n  observed: 2026-12-09 run-1\n\n## Code paths\n- ${glob}\n  observed: 2026-12-09 run-1\n\n## Traps\n`;

test('brief --from-diff diffs from the merge-base plus the working tree and untracked files, and runs in INIT_CWD by default', T, () => {
  const kit = kitWith('e2e-kit-diff-');
  const repo = tmp('e2e-kit-app-');
  try {
    put(kit, 'areas/jobs.md', AREA('jobs', 'src/jobs/**'));
    put(kit, 'areas/billing.md', AREA('billing', 'src/billing/**'));
    put(kit, 'areas/admin.md', AREA('admin', 'src/admin/**'));
    initRepo(repo);
    for (const f of ['src/jobs/a.ts', 'src/billing/b.ts', 'src/admin/c.ts']) put(repo, f, '1');
    git(repo, 'add', '.');
    git(repo, 'commit', '-q', '-m', 'base');
    git(repo, 'checkout', '-q', '-b', 'feature');
    put(repo, 'src/jobs/a.ts', '2');
    git(repo, 'commit', '-qam', 'feature work');
    git(repo, 'checkout', '-q', 'main');
    put(repo, 'src/billing/b.ts', '2'); // main moved on: a two-dot diff against main would show this as a change of the feature
    git(repo, 'commit', '-qam', 'main moves');
    git(repo, 'checkout', '-q', 'feature');
    put(repo, 'src/admin/c.ts', '2'); // a working-tree change, not committed
    put(repo, 'src/jobs/new-file.ts', 'x'); // untracked
    put(repo, 'notes/todo.md', 'x'); // untracked and unmapped
    const r = node([path.join(kit, 'scripts', 'brief.mjs'), '--today', NOW, '--from-diff', 'main'], { cwd: kit, env: { ...process.env, INIT_CWD: repo } });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /areas touched: jobs, admin/, 'the merge-base diff, the working tree and the untracked file');
    assert.doesNotMatch(r.stdout, /# billing/, 'what main did since the branch point is not the change');
    assert.match(r.stdout, /unmapped: notes\/todo\.md/);
  } finally {
    rm(kit);
    rm(repo);
  }
});

// ---- 6. the 3k cap --------------------------------------------------------------------------------------------------

test('brief never exceeds 3000 characters: many specs are cut by whole lines with a notice', T, () => {
  const kit = kitWith('e2e-kit-cap-');
  try {
    const specs = Array.from({ length: 70 }, (_, i) => `specs/regression/big/s${i}.spec.ts`);
    for (const s of specs) put(kit, s, `test('${'a long title for a test that does many things '.repeat(8)}${s}', async () => {});\n`);
    put(kit, 'areas/big.md', `# Area: big\n\n## Routes\n- \`/big\`\n  observed: 2026-12-09 run-1\n\n## Regression specs\n${specs.map((s) => `- ${s}\n  proved: 2026-12-09 run by a command\n`).join('')}\n## Traps\n- a trap\n  observed: 2026-12-09 run-1\n`);
    const r = run(kit, 'brief.mjs', '--today', NOW, 'big');
    assert.equal(r.status, 0, r.stderr);
    assert.ok(r.stdout.trimEnd().length <= 3000, `${r.stdout.length}`);
    assert.match(r.stdout, /\(\d+ line\(s\) cut; more in areas\/big\.md\)/);
    for (const l of r.stdout.split('\n').filter((x) => /^    tests:/.test(x))) assert.ok(l.length <= 140, 'a titles line is capped');
    const all = run(kit, 'brief.mjs', '--today', NOW, 'all');
    assert.match(all.stdout, /big {2}cut \d+ line\(s\)/);
  } finally {
    rm(kit);
  }
});

test('brief takes a unique partial tag only: an ambiguous one prints the usage', T, () => {
  const kit = kitWith('e2e-kit-partial-');
  try {
    put(kit, 'areas/job-list.md', AREA('job-list', 'a/**'));
    put(kit, 'areas/job-drawer.md', AREA('job-drawer', 'b/**'));
    assert.equal(run(kit, 'brief.mjs', '--today', NOW, 'job-d').status, 0);
    const amb = run(kit, 'brief.mjs', '--today', NOW, 'job');
    assert.equal(amb.status, 1);
    assert.match(amb.stdout, /ambiguous.*job-list, job-drawer|ambiguous.*job-drawer, job-list/);
  } finally {
    rm(kit);
  }
});

// ---- 1 and 8. upgrading an old kit; nothing is dropped --------------------------------------------------------------

const LEGACY = [
  '# Kit catalog: demo',
  '',
  'What a run needs to know about this kit before it writes a spec. Identities, environments are in the map.',
  '',
  '## Areas',
  '',
  'Identities: the `identities.ts` names that reach the area.',
  '',
  '| Area tag | Screens and routes | Identities | Helper recipes | Product map | Regression specs | Page objects | Proved |',
  '|---|---|---|---|---|---|---|---|',
  '| `jobs` | `/jobs` | `agent` | none | none | none | none | 2026-12-02 build |',
  '',
  '## Locator traps',
  '',
  '- `@jobs` the drawer closes on escape',
].join('\n');

test('an old single-table kit is upgraded by copying the template\'s scripts and areas/all.md, then migrating; brief then prints its areas', T, () => {
  const kit = kitWith('e2e-kit-upgrade-');
  try {
    put(kit, 'catalog.md', LEGACY);
    put(kit, 'identities.ts', "export const IDENTITIES = [\n  { name: 'agent', role: 'Support agent.', userEnv: 'A', passEnv: 'B' },\n];\n");
    put(kit, 'areas/all.md', tpl('areas/all.md')); // the upgrade copied the template's empty shared file
    const before = run(kit, 'brief.mjs', 'jobs');
    assert.match(before.stdout, /npm run migrate-catalog/, 'brief says what to do when only the old catalog exists');
    const m = run(kit, 'migrate-catalog.mjs', '--today', NOW);
    assert.equal(m.status, 0, m.stderr);
    const out = run(kit, 'brief.mjs', '--today', NOW, 'jobs');
    assert.equal(out.status, 0, out.stderr);
    assert.match(out.stdout, /# jobs[\s\S]*\/jobs[\s\S]*the drawer closes on escape/);
    assert.equal(run(kit, 'catalog.mjs', '--check').status, 0);
    // A shared file that holds facts is never overwritten.
    put(kit, 'catalog.md', LEGACY.replace('| `jobs` |', '| `all` |'));
    put(kit, 'areas/all.md', '# Area: all\n\n## Traps\n- shared\n  observed: 2026-12-01 run-1\n');
    assert.equal(run(kit, 'migrate-catalog.mjs').status, 1);
    const skill = fs.readFileSync(path.join(DIR, 'references', 'modes.md'), 'utf8'); // plan 085 S7b: the harvest's upgrade rules moved here
    assert.match(skill, /`areas\/`, `catalog\.md`, `stack\.config\.json` and `harvest-log\.md` are never copied over an existing kit/);
    assert.match(skill, /`npm run migrate-catalog` once in the same upgrade/);
  } finally {
    rm(kit);
  }
});

test('migrate-catalog refuses, naming the lines, when a line is in a section or shape it cannot place; nothing is written', T, () => {
  const kit = kitWith('e2e-kit-drop-');
  try {
    const text = `${LEGACY}\n  a continuation of the trap above\n\n## Notes\n\nSomething the team wrote here.\n`;
    put(kit, 'catalog.md', text);
    const r = run(kit, 'migrate-catalog.mjs', '--today', NOW);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /cannot place 3 line\(s\)/);
    assert.match(r.stderr, /a continuation of the trap above/);
    assert.match(r.stderr, /## Notes/);
    assert.match(r.stderr, /Something the team wrote here\./);
    assert.ok(!fs.existsSync(path.join(kit, 'areas')));
    assert.equal(fs.readFileSync(path.join(kit, 'catalog.md'), 'utf8'), text);
    put(kit, 'catalog.md', LEGACY); // the template's own intro lines are not facts
    assert.equal(run(kit, 'migrate-catalog.mjs', '--today', NOW).status, 0);
  } finally {
    rm(kit);
  }
});

// ---- 5. the catalog never goes stale or conflicts -------------------------------------------------------------------

function learnKit() {
  const kit = kitWith('e2e-kit-learn2-');
  initRepo(kit);
  put(kit, '.gitattributes', tpl('.gitattributes'));
  put(kit, 'areas/x.md', AREA('x', 'src/**'));
  run(kit, 'catalog.mjs');
  git(kit, 'add', '.');
  git(kit, 'commit', '-q', '-m', 'seed');
  return kit;
}
const PROOF = 'proved: 2026-12-10 run by a command';
const learn = (kit, fact) => run(kit, 'learn.mjs', '--area', 'x', '--kind', 'trap', '--fact', fact, '--proof', PROOF);

test('learn regenerates the catalog in the same commit and refuses a kind that is not in the allow-list', T, () => {
  const kit = learnKit();
  try {
    const r = learn(kit, 'a trap');
    assert.equal(r.status, 0, r.stderr);
    assert.equal(git(kit, 'show', '--name-only', '--format=', 'HEAD').stdout.trim().split(/\r?\n/).sort().join(','), 'areas/x.md,catalog.md');
    assert.equal(run(kit, 'catalog.mjs', '--check').status, 0, 'the committed catalog is current');
    assert.equal(git(kit, 'status', '--porcelain').stdout.trim(), '');
    for (const kind of ['constructor', '__proto__', 'toString']) {
      const bad = run(kit, 'learn.mjs', '--area', 'x', '--kind', kind, '--fact', 'y', '--proof', PROOF);
      assert.equal(bad.status, 1, kind);
      assert.match(bad.stderr, /unknown kind/);
    }
    const src = tpl('scripts/learn.mjs');
    assert.doesNotMatch(src, /'reset'/, 'no git reset (R-GIT-01)');
  } finally {
    rm(kit);
  }
});

test('closeWorktree resolves a catalog.md conflict by regenerating it, keeps both runs\' facts, and leaves a current catalog', T, () => {
  const kit = learnKit();
  const base = tmp('e2e-kit-runs2-');
  const wt = path.join(base, 'run');
  try {
    fs.mkdirSync(path.join(kit, 'node_modules'));
    assert.equal(openWorktree(kit, wt, 'run/r1'), 0);
    assert.equal(learn(wt, 'run fact one').status, 0);
    assert.equal(learn(wt, 'run fact two').status, 0);
    assert.equal(learn(kit, 'other run fact').status, 0); // the kit moved meanwhile: its catalog.md differs from the run's
    assert.equal(closeWorktree(kit, wt, 'run/r1'), 0);
    const x = fs.readFileSync(path.join(kit, 'areas', 'x.md'), 'utf8');
    for (const f of ['run fact one', 'run fact two', 'other run fact']) assert.ok(x.includes(f), f);
    assert.equal(run(kit, 'catalog.mjs', '--check').status, 0, 'the catalog is current after the merge');
    assert.equal(git(kit, 'status', '--porcelain').stdout.trim(), '');
    assert.match(fs.readFileSync(path.join(DIR, 'references', 'retro.md'), 'utf8'), /regenerates `catalog\.md`[^\n]*never merged/);
  } finally {
    git(kit, 'worktree', 'prune');
    rm(base);
    rm(kit);
  }
});

test('closeWorktree regenerates catalog.md only when it is the generated form; an old single-table catalog is never overwritten', T, () => {
  const kit = learnKit();
  const base = tmp('e2e-kit-runs3-');
  const wt = path.join(base, 'run');
  const OLD = '# Kit catalog: demo\n\n## Areas\n\n| Area tag | Screens and routes |\n|---|---|\n| `x` | `/x` |\n';
  try {
    put(kit, 'catalog.md', OLD);
    git(kit, 'add', '.');
    git(kit, 'commit', '-q', '-m', 'old catalog');
    fs.mkdirSync(path.join(kit, 'node_modules'));
    assert.equal(openWorktree(kit, wt, 'run/r1'), 0);
    put(wt, 'areas/y.md', AREA('y', 'y/**'));
    git(wt, 'add', '.');
    git(wt, 'commit', '-q', '-m', 'run adds an area');
    assert.equal(closeWorktree(kit, wt, 'run/r1'), 0);
    assert.equal(fs.readFileSync(path.join(kit, 'catalog.md'), 'utf8'), OLD, 'the old catalog is untouched');
    assert.equal(git(kit, 'log', '--format=%s', '-1').stdout.trim(), 'run adds an area', 'no regenerated catalog commit');
    // A conflict in a catalog that is not generated stops with the file named.
    assert.equal(openWorktree(kit, path.join(base, 'run2'), 'run/r2'), 0);
    put(path.join(base, 'run2'), 'catalog.md', `${OLD}| \`x\` | run |\n`);
    git(path.join(base, 'run2'), 'commit', '-qam', 'run edit');
    put(kit, 'catalog.md', `${OLD}| \`x\` | kit |\n`);
    git(kit, 'commit', '-qam', 'kit edit');
    const errors = [];
    const original = console.error;
    console.error = (m) => errors.push(String(m));
    try {
      assert.equal(closeWorktree(kit, path.join(base, 'run2'), 'run/r2'), 1);
    } finally {
      console.error = original;
    }
    assert.match(errors.join('\n'), /conflict in catalog\.md/);
    git(path.join(base, 'run2'), 'rebase', '--abort');
  } finally {
    git(kit, 'worktree', 'prune');
    rm(base);
    rm(kit);
  }
});

// ---- 7. the docs no longer describe the old catalog -----------------------------------------------------------------

test('the skill and the kit docs point to areas/<tag>.md and brief, not to the old catalog tables', T, () => {
  const read = (p) => fs.readFileSync(path.join(DIR, p), 'utf8');
  // Review round 2: what a run writes while it proves, and the last mentions of the catalog's tables.
  // Plan 086 S6: the "What makes it reusable" text moved from SKILL.md to references/architecture.md §1.
  const kitText = read('SKILL.md') + read('references/architecture.md');
  assert.doesNotMatch(kitText, /it writes only `specs\/tickets\/<KEY>\/`/);
  assert.match(read('references/architecture.md'), /record facts with `npm run learn` in its own kit worktree/);
  assert.doesNotMatch(read('references/catalog.md'), /the catalog's test data/);
  assert.doesNotMatch(read('references/ui-traps.md'), /Locator traps|the catalog has no line|into a catalog\b/);
  assert.match(read('references/ui-traps.md'), /areas\/<tag>\.md/);
  assert.doesNotMatch(read('references/catalog.md'), /Locator traps:[^\n]*`catalog\.md`|Areas: tag[^\n]*`catalog\.md`/);
  assert.match(read('references/catalog.md'), /areas\/<tag>\.md/);
  assert.match(read('references/architecture.md'), /`areas\/<tag>\.md`/);
  for (const [f, old] of [['docs/red-triage.md', /catalog\.md`, Locator traps|Locator traps line in the catalog|check the catalog's Locator traps/], ['docs/page-objects.md', /Locator traps line in the catalog/], ['docs/test-data.md', /`catalog\.md`, Test data/], ['docs/capabilities/lookup.md', /`catalog\.md`, Test data/]]) {
    const t = tpl(f);
    assert.doesNotMatch(t, old, f);
    assert.match(t, /areas\/<tag>\.md|npm run brief/, f);
  }
});


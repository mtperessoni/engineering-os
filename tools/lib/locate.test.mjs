// Offline tests for the run-folder helpers of tools/lib/locate.mjs (plan 070 slice 4): named roots, run names, previous run.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { parseRunName, newRunName, previousRun, externalRoots, inRepoRoots, findInRepo, ticketsDir, runsDir } from './locate.mjs';

const T = { timeout: 30000 };
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-locate-')); made.push(d); return d; };
const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const fwd = (p) => p.replace(/\\/g, '/');

test('parseRunName reads the old <playbook>-r<N> and the new <playbook>-<yyyymmdd>-<4 hex>', T, () => {
  assert.deepEqual(parseRunName('bug-resolution-r12'), { playbook: 'bug-resolution', legacy: true, n: 12 });
  assert.deepEqual(parseRunName('pr-review-20261202-a1f3'), { playbook: 'pr-review', legacy: false, date: '20261202', hex: 'a1f3' });
  assert.deepEqual(parseRunName('2026-11-06-bug-resolution-x-1-r1'), { playbook: '2026-11-06-bug-resolution-x-1', legacy: true, n: 1 });
  for (const bad of ['bug-resolution', 'bug-resolution-r0', 'bug-resolution-20261202-a1f', 'bug-resolution-20261202-A1F3', 'r1', '-r1']) assert.equal(parseRunName(bad), null, bad);
});

test('newRunName is <playbook>-<yyyymmdd>-<4 hex> (UTC date) and never a name already taken', T, () => {
  const now = new Date('2026-12-02T23:59:00Z');
  assert.match(newRunName('bug-resolution', { now }), /^bug-resolution-20261202-[0-9a-f]{4}$/);
  const draws = [Buffer.from('abcd', 'hex'), Buffer.from('abcd', 'hex'), Buffer.from('0102', 'hex')];
  const name = newRunName('pr-review', { now, taken: new Set(['pr-review-20261202-abcd']), random: () => draws.shift() });
  assert.equal(name, 'pr-review-20261202-0102');
});

test('previousRun is the latest earlier run of the playbook by started, whatever the id style', T, () => {
  const runs = path.join(tmp(), 'T-1', 'runs');
  const put = (name, started) => write(path.join(runs, name, 'state.yaml'), `playbook: x\nstarted: "${started}"\n`);
  put('bug-resolution-r1', '2026-11-01T10:00:00Z');
  put('bug-resolution-20261120-0a0a', '2026-11-20T10:00:00Z');
  put('bug-resolution-r2', '2026-11-10T10:00:00Z');
  put('pr-review-20261125-ffff', '2026-11-25T10:00:00Z');
  put('bug-resolution-20261201-bbbb', '2026-12-01T10:00:00Z'); // a later one: not "earlier"
  assert.equal(previousRun(runs, 'bug-resolution', '2026-11-30T00:00:00Z'), 'bug-resolution-20261120-0a0a');
  assert.equal(previousRun(runs, 'bug-resolution'), 'bug-resolution-20261201-bbbb');
  assert.equal(previousRun(runs, 'doc-audit'), null);
  assert.equal(previousRun(path.join(runs, 'none'), 'bug-resolution'), null);
});

test('external roots keep the Vault paths: no path renamed', T, () => {
  const r = externalRoots('C:/V', 'proj');
  assert.deepEqual(r, { knowledge: 'C:/V/projects/proj/', method: 'C:/V/projects/proj/', artifacts: 'C:/V/projects/proj/tickets/', project_file: 'C:/V/projects/proj/project.yaml' });
  assert.equal(ticketsDir('C:/V', 'proj'), path.join('C:/V', 'projects', 'proj', 'tickets'));
  assert.equal(runsDir('C:/V/projects/proj/tickets', 'ABC-1'), path.join('C:/V/projects/proj/tickets', 'ABC-1', 'runs'));
});

test('in-repo roots: .eos/ for knowledge and method, the git common dir for artifacts', T, () => {
  const r = inRepoRoots('C:/R', 'C:/R/.git');
  assert.deepEqual(r, { knowledge: 'C:/R/.eos/knowledge/', method: 'C:/R/.eos/method/', artifacts: 'C:/R/.git/eos-artifacts/tickets/', project_file: 'C:/R/.eos/project.yaml' });
});

test('findInRepo reads .eos/project.yaml with mode: in-repo from the repository or a folder inside it, and ignores external mode', T, () => {
  const d = tmp();
  execFileSync('git', ['init', '-q'], { cwd: d, stdio: 'ignore' });
  write(path.join(d, '.eos', 'project.yaml'), 'id: team\nmode: in-repo\n');
  write(path.join(d, 'src', 'deep', 'x.txt'), 'x');
  const a = findInRepo(d);
  assert.equal(a.project.id, 'team');
  assert.equal(fwd(a.root).toLowerCase(), fwd(fs.realpathSync.native(d)).toLowerCase());
  assert.equal(findInRepo(path.join(d, 'src', 'deep')).project.id, 'team');
  write(path.join(d, '.eos', 'project.yaml'), 'id: team\nmode: external\n');
  assert.equal(findInRepo(d), null);
  assert.equal(findInRepo(tmp()), null, 'no repository, no .eos');
});

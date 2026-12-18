// Plan 104 S1: fields of form only are defaulted with a warning (EFF-37), a stale open run no longer blocks `ledger.mjs new`, and
// `close` reports what validate finds after the close and names the records sync. The outward target keys stay refused.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { append, defaultFormFields, staleReason, recordsSyncLine, STALE_DAYS } from './ledger.mjs';

const T = { timeout: 30000 };
const CLI = path.join(import.meta.dirname, 'ledger.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-lenient-')); made.push(d); return d; };
const put = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const lines = (run) => fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const TPL = fs.readFileSync(path.join(import.meta.dirname, '..', '..', 'playbooks', '_shared', 'state.yaml'), 'utf8');
const state = (name, { started = '2026-12-17T10:00:00Z', layout = true } = {}) => {
  let t = TPL.replace('"<playbook>"', 'bug-resolution').replace('"<subject>"', 'ABC-1').replace('"<project id>"', 'team')
    .replace('run: r1', `run: ${name}`).replace(/"<ISO 8601>"/g, `"${started}"`);
  if (!layout) t = t.replace(/^layout: 2.*\n/m, '');
  return t;
};
function openRun(name = 'bug-resolution-20261217-ab12', opts) {
  const run = path.join(tmp(), 'ABC-1', 'runs', name);
  put(path.join(run, 'state.yaml'), state(name, opts));
  put(path.join(run, 'intake.md'), '# intake\n');
  return run;
}

test('a side_effect with no host_id and a gate with no evidence are written with a default and a warning', T, () => {
  const run = openRun();
  const warnings = [];
  append(run, 'side_effect', { action: 'commit', target: 'app@fix/abc-1#fix' }, { warnings });
  append(run, 'gate', { id: 'G1', result: 'pass' }, { warnings });
  const [se, gate] = lines(run);
  assert.equal(se.host_id, 'none');
  assert.equal(gate.evidence, 'none cited');
  assert.equal(warnings.filter((w) => /host_id|no evidence/.test(w)).length, 2, warnings.join('\n'));
  const rec = fs.readFileSync(path.join(run, 'refusals.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.ok(rec.every((r) => r.level === 'warning'), 'recorded as warnings, never refusals');
});

test('an evidence kind outside the list is written as plain evidence; reproduction keeps its kind for the cockpit', T, () => {
  const run = openRun();
  const ev = { id: 'E-1', claim: 'red at the base', status: 'confirmed', artifact: 'evidence/e1.txt' };
  const warnings = [];
  append(run, 'evidence', { ...ev, kind: 'hunch' }, { warnings });
  append(run, 'evidence', { ...ev, id: 'E-2', kind: 'reproduction' }, { warnings });
  const [a, b] = lines(run);
  assert.equal(a.evidence_kind, undefined);
  assert.equal(b.evidence_kind, 'reproduction');
  assert.ok(warnings.some((w) => /hunch/.test(w)));
  assert.deepEqual(defaultFormFields('evidence', { ...ev, evidence_kind: 'guess' }), ev);
});

test('the outward target keys keep their refusal (commit, push and PR)', T, () => {
  const run = openRun();
  assert.throws(() => append(run, 'side_effect', { action: 'push', target: 'app', host_id: 1 }), /push target must be/);
  assert.throws(() => append(run, 'side_effect', { action: 'commit', target: 'app', host_id: 1 }), /commit target must be/);
  assert.throws(() => append(run, 'side_effect', { action: 'pr', target: 'app#1', host_id: 1 }), /pr target must be/);
  assert.ok(!fs.existsSync(path.join(run, 'ledger.jsonl')) || lines(run).length === 0, 'nothing written');
});

test('staleReason: live within the window, stale past it or under an older layout', T, () => {
  const run = openRun();
  const now = new Date('2026-12-18T10:00:00Z');
  put(path.join(run, 'ledger.jsonl'), JSON.stringify({ ts: '2026-12-17T10:00:00Z', kind: 'step', step: 'P1', result: 'x' }) + '\n');
  const st = { layout: 2, started: '2026-12-01T00:00:00Z' };
  assert.equal(staleReason(run, st, now), null, 'the last ledger line is a day old');
  assert.match(staleReason(run, st, new Date(Date.parse('2026-12-17T10:00:00Z') + (STALE_DAYS + 1) * 86400000)), /idle 8 days/);
  assert.match(staleReason(run, { started: '2026-12-17T10:00:00Z' }, now), /older run contract/);
});

const gitRepo = () => {
  const d = tmp();
  const git = (...a) => execFileSync('git', a, { cwd: d, stdio: ['ignore', 'pipe', 'pipe'] });
  git('init', '-q'); git('config', 'user.email', 'dev@example.org'); git('remote', 'add', 'origin', 'https://example.org/team/app.git');
  put(path.join(d, '.eos', 'project.yaml'), 'id: team\nmode: in-repo\nrepos:\n  app: { remote: "example.org/team/app" }\n');
  return d;
};
const cli = (cwd, ...args) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8', env: { ...process.env, EOS_VAULT: '', EOS_CORE: tmp() } });
const field = (out, k) => out.split('\n').find((l) => l.startsWith(`${k}: `))?.slice(k.length + 2);

test('ledger new refuses on a live open run and closes a stale one abandoned, then starts fresh', T, () => {
  const d = gitRepo();
  const first = cli(d, 'new', 'bug-resolution', 'ABC-9', '--cwd', d, '--now', '2026-12-01T10:00:00Z');
  assert.equal(first.status, 0, first.stderr);
  const run = field(first.stdout, 'run');
  const live = cli(d, 'new', 'bug-resolution', 'ABC-9', '--cwd', d, '--now', '2026-12-03T10:00:00Z');
  assert.equal(live.status, 1, 'two days idle: live, resume it');
  assert.match(live.stdout, /resume it/);
  const later = cli(d, 'new', 'bug-resolution', 'ABC-9', '--cwd', d, '--now', '2026-12-18T10:00:00Z');
  assert.equal(later.status, 0, later.stdout + later.stderr);
  assert.match(later.stdout, /abandoned: bug-resolution-\d{8}-[0-9a-f]{4}: it has been idle 17 days/);
  assert.notEqual(field(later.stdout, 'run'), run);
  const st = fs.readFileSync(path.join(run, 'state.yaml'), 'utf8');
  assert.match(st, /^status: abandoned/m);
  assert.match(st, /^next: END/m);
  const tail = lines(run).at(-1);
  assert.equal(tail.next, 'END');
  assert.match(tail.result, /closed abandoned by ledger\.mjs new/);
});

test('close exits 0 when validate still finds something after the close, reported as warnings, and names the sync', T, () => {
  const run = openRun();
  put(path.join(run, 'ledger.jsonl'), JSON.stringify({ ts: '2026-12-17T10:00:00Z', kind: 'step', step: 'P1', result: 'x' }) + '\n');
  // an old line with no result: a finding validate still reports after the close
  put(path.join(run, 'ledger.jsonl'), fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8') + JSON.stringify({ ts: '2026-12-17T10:01:00Z', kind: 'step', step: 'P2' }) + '\n');
  put(path.join(run, 'work/final.md'), '# Final\n\n- Fixed (confirmed).\n');
  const r = spawnSync(process.execPath, [CLI, 'close', run, 'done', '--final', path.join(run, 'work/final.md')], { encoding: 'utf8', windowsHide: true });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.match(r.stdout, /^warning: .*missing field result/m);
  assert.match(r.stdout, /^records sync: /m);
});

test('recordsSyncLine: a Vault project with remote allowed gets the vault-sync command; local-only, restricted and fixture none', T, () => {
  const v = tmp();
  const mk = (id, yaml) => { put(path.join(v, 'projects', id, 'project.yaml'), yaml); const r = path.join(v, 'projects', id, 'tickets', 'ABC-1', 'runs', 'bug-resolution-20261217-ab12'); fs.mkdirSync(r, { recursive: true }); return r; };
  assert.match(recordsSyncLine(mk('shop', 'id: shop\nremote: allowed\n')), /vault-sync\.mjs" --vault ".*" --paths ".*bug-resolution-20261217-ab12" .* --push$/);
  assert.match(recordsSyncLine(mk('local', 'id: local\nremote: local-only\n')), /none \(the project keeps its runs on this machine\)/);
  assert.match(recordsSyncLine(mk('secret', 'id: secret\nsensitivity: restricted\nremote: allowed\n')), /none \(a restricted project\)/);
  assert.match(recordsSyncLine(mk('fixture', 'id: fixture\nremote: allowed\n')), /none \(an evaluation run\)/);
  assert.match(recordsSyncLine(path.join(v, '.git', 'eos-artifacts', 'tickets', 'X', 'runs', 'r')), /artifacts\/sync\.mjs" sync .*owner asked/);
});

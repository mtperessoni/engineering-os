// Tests for compress.mjs (plan 022): cold files compressed in place, bytes proven unchanged. Offline, temporary folders
// and a fake compressor only; the real compact.exe is never called.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scan, apply, compactCompressor, unsupported } from './compress.mjs';

const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const T = { timeout: 5000 };
const DAY = 86400000;
const NOW = Date.UTC(2026, 10, 8, 12, 0, 0);
const BIG = 'x'.repeat(70 * 1024);

function put(root, rel, content = BIG, ageDays = 10) {
  const f = path.join(root, ...rel.split('/'));
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, content);
  const t = new Date(NOW - ageDays * DAY);
  fs.utimesSync(f, t, t);
  return f;
}

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-compress-t-'));
  made.push(root);
  const home = path.join(root, 'home'); const vault = path.join(root, 'vault'); const backups = path.join(root, 'backups');
  // Transcripts: cold main and subagent transcripts are candidates; young, small, memory and media are not.
  put(home, '.claude/projects/c--repo/aaaa.jsonl');
  put(home, '.claude/projects/c--repo/aaaa/subagents/agent-1.jsonl');
  put(home, '.claude/projects/c--repo/bbbb.jsonl', BIG, 2);
  put(home, '.claude/projects/c--repo/cccc.jsonl', 'small');
  put(home, '.claude/projects/c--repo/memory/MEMORY.md');
  put(home, '.claude/projects/c--repo/aaaa/tool-results/shot.png');
  put(home, '.claude/file-history/aaaa/f1@v1');
  // Runs: a closed run's evidence is a candidate, never its state.yaml or ledger.jsonl; an open run is never touched.
  put(vault, 'projects/a/tickets/T-1/runs/bug-resolution-r1/state.yaml', `status: done\n${BIG}`);
  put(vault, 'projects/a/tickets/T-1/runs/bug-resolution-r1/ledger.jsonl');
  put(vault, 'projects/a/tickets/T-1/runs/bug-resolution-r1/evidence/full-suite.txt');
  put(vault, 'projects/a/tickets/T-2/runs/bug-resolution-r1/state.yaml', 'status: active\n');
  put(vault, 'projects/a/tickets/T-2/runs/bug-resolution-r1/evidence/full-suite.txt');
  put(vault, 'projects/a/tickets/T-1/logs/2026-11-01-aaaa.yaml');
  put(vault, 'metrics/evals/skill-creator/v03/review.html');
  // Backups: a complete snapshot is a candidate; a partial one is not.
  put(backups, '20261101T000000Z/manifest.json', '{}');
  put(backups, '20261101T000000Z/projects/a/tickets/T-1/runs/bug-resolution-r1/evidence/full-suite.txt');
  put(backups, '.20261102T000000Z.partial/projects/x.txt');
  return { root, home, vault, backups };
}

const rel = (fx, f) => path.relative(fx.root, f).split(path.sep).join('/');
const listed = (fx, r) => r.files.map((f) => `${f.class} ${rel(fx, f.path)}`).sort();

test('scan lists cold files per class and leaves young, small, media, open-run and core run files out', T, () => {
  const fx = fixture();
  const r = scan({ home: fx.home, vault: fx.vault, backups: fx.backups, now: NOW });
  assert.deepEqual(listed(fx, r), [
    'backups backups/20261101T000000Z/projects/a/tickets/T-1/runs/bug-resolution-r1/evidence/full-suite.txt',
    'evals vault/metrics/evals/skill-creator/v03/review.html',
    'file-history home/.claude/file-history/aaaa/f1@v1',
    'runs vault/projects/a/tickets/T-1/runs/bug-resolution-r1/evidence/full-suite.txt',
    'transcripts home/.claude/projects/c--repo/aaaa.jsonl',
    'transcripts home/.claude/projects/c--repo/aaaa/subagents/agent-1.jsonl',
  ]);
  assert.equal(r.totals.transcripts.count, 2);
  assert.equal(r.totals.transcripts.bytes, 2 * BIG.length);
});

test('apply compresses each file once, proves its bytes unchanged and records it; the next scan skips it', T, () => {
  const fx = fixture();
  const map = scan({ home: fx.home, vault: fx.vault, backups: fx.backups, now: NOW });
  const calls = [];
  const r = apply({ map, vault: fx.vault, compressor: (f) => calls.push(f) });
  assert.equal(r.compressed, map.files.length);
  assert.deepEqual(r.skipped, []);
  assert.deepEqual(calls.sort(), map.files.map((f) => f.path).sort());
  const again = scan({ home: fx.home, vault: fx.vault, backups: fx.backups, now: NOW });
  assert.deepEqual(again.files, []);
});

test('a file appended after its compression is listed again', T, () => {
  const fx = fixture();
  apply({ map: scan({ home: fx.home, vault: fx.vault, backups: fx.backups, now: NOW }), vault: fx.vault, compressor: () => {} });
  const f = path.join(fx.home, '.claude', 'projects', 'c--repo', 'aaaa.jsonl');
  fs.appendFileSync(f, '{"x":1}\n');
  const t = new Date(NOW - 9 * DAY); fs.utimesSync(f, t, t);
  const again = scan({ home: fx.home, vault: fx.vault, backups: fx.backups, now: NOW });
  assert.deepEqual(listed(fx, again), ['transcripts home/.claude/projects/c--repo/aaaa.jsonl']);
});

test('apply skips a file that changed or vanished since the scan', T, () => {
  const fx = fixture();
  const map = scan({ home: fx.home, vault: fx.vault, backups: fx.backups, now: NOW });
  const gone = map.files.find((f) => f.class === 'evals').path;
  const grown = map.files.find((f) => f.class === 'transcripts').path;
  fs.rmSync(gone);
  fs.appendFileSync(grown, 'more');
  const calls = [];
  const r = apply({ map, vault: fx.vault, compressor: (f) => calls.push(f) });
  assert.equal(r.compressed, map.files.length - 2);
  assert.deepEqual(r.skipped.map((s) => s.path).sort(), [gone, grown].sort());
  assert.ok(!calls.includes(gone) && !calls.includes(grown));
});

test('apply stops at the first file whose bytes differ after compression, and does not record it', T, () => {
  const fx = fixture();
  const map = scan({ home: fx.home, vault: fx.vault, backups: fx.backups, now: NOW });
  assert.throws(() => apply({ map, vault: fx.vault, compressor: (f) => fs.appendFileSync(f, 'corrupt') }), /bytes changed/);
  const state = JSON.parse(fs.readFileSync(path.join(fx.vault, 'local', 'compress-state.json'), 'utf8'));
  assert.deepEqual(Object.keys(state.files), []);
});

test('apply forgets files that no longer exist, so the state does not grow forever', T, () => {
  const fx = fixture();
  apply({ map: scan({ home: fx.home, vault: fx.vault, backups: fx.backups, now: NOW }), vault: fx.vault, compressor: () => {} });
  const gone = path.join(fx.vault, 'metrics', 'evals', 'skill-creator', 'v03', 'review.html');
  fs.rmSync(gone);
  apply({ map: { files: [] }, vault: fx.vault, compressor: () => {} });
  const state = JSON.parse(fs.readFileSync(path.join(fx.vault, 'local', 'compress-state.json'), 'utf8'));
  assert.equal(Object.keys(state.files).length, 5);
  assert.ok(!Object.values(state.files).some((v) => v.class === 'evals'));
});

test('a running, partial, abandoned or quoted status is read as the run state says', T, () => {
  const fx = fixture();
  const run = (t, s) => put(fx.vault, `projects/a/tickets/${t}/runs/r1/state.yaml`, `status: ${s}\n`) && put(fx.vault, `projects/a/tickets/${t}/runs/r1/evidence/out.txt`);
  run('R', 'running'); run('P', 'partial'); run('A', 'abandoned'); run('Q', '"done"');
  const r = scan({ vault: fx.vault, now: NOW });
  const runs = r.files.filter((f) => f.class === 'runs').map((f) => rel(fx, f.path)).sort();
  assert.deepEqual(runs, ['A', 'P', 'Q', 'T-1'].map((t) => `vault/projects/a/tickets/${t}/runs/${t === 'T-1' ? 'bug-resolution-r1/evidence/full-suite.txt' : 'r1/evidence/out.txt'}`));
});

test('the real compressor refuses off Windows', T, () => {
  assert.throws(() => compactCompressor({ platform: 'linux' })('x'), /Windows/);
  assert.equal(compactCompressor({ platform: 'win32' }).unsupported, null);
  assert.equal(unsupported('win32'), null);
});

test('off Windows apply says once that the OS cannot compress, and touches no file and no state', T, () => {
  const fx = fixture();
  const map = scan({ home: fx.home, vault: fx.vault, backups: fx.backups, now: NOW });
  assert.ok(map.files.length > 0);
  const before = map.files.map((f) => fs.statSync(f.path).mtimeMs);
  for (const platform of ['linux', 'darwin']) {
    const r = apply({ map, vault: fx.vault, compressor: compactCompressor({ platform }) });
    assert.deepEqual(r, { compressed: 0, bytes: 0, skipped: [], unsupported: unsupported(platform) });
    assert.match(r.unsupported, new RegExp(`not supported on this OS \\(${platform}\\).*C7 skipped`));
  }
  assert.deepEqual(map.files.map((f) => fs.statSync(f.path).mtimeMs), before);
  assert.ok(!fs.existsSync(path.join(fx.vault, 'local', 'compress-state.json')), 'no state written');
});

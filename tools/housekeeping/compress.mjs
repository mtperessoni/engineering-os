#!/usr/bin/env node
// compress: compress cold files in place, the bytes every reader sees unchanged (plan 022). Node >= 24, no dependencies.
// Windows' file compression (`compact /c /exe:lzx`, WOF) stores a file smaller while every read returns the same bytes,
// size and mtime: the ledger's sha256 pins, the audit, the cockpit, run-log and `/resume` need no change. Appending to a
// compressed file works (Windows stores it uncompressed again); `compact /u <file>` undoes it. Manual only: no hook or
// schedule runs it; /housekeeping offers it as item C7.
//   node compress.mjs scan [--days 7] [--min-kb 64] [--out <map.json>]   list cold files per class; changes nothing
//   node compress.mjs apply --map <map.json>                            compress the listed files; hash before and after
//   node compress.mjs status                                            files compressed so far, by class
// Classes: transcripts (~/.claude/projects, never memory/), file-history (~/.claude/file-history), runs (closed run
// folders of the Vault, never their state.yaml or ledger.jsonl), evals (<Vault>/metrics/evals), backups (complete
// snapshots of tools/vault/backup.mjs). Cold: mtime older than --days and at least --min-kb; media that is already
// compressed is skipped. State: <Vault>/local/compress-state.json (path, size, mtime), so a rerun skips what is done and
// a file appended since is listed again. compact's exit code is 0 even for a missing file, so the proof is the hash and
// the gain is read from the volume's free space. Off Windows there is no such compressor: scan and apply each say so in
// one line and change nothing, so /housekeeping's C7 step ends there.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { locateVault } from '../lib/locate.mjs';
import { resolveDest } from '../vault/backup.mjs';

const CORE = path.resolve(import.meta.dirname, '..', '..');
const DAY = 86400000;
const CLOSED = new Set(['done', 'partial', 'abandoned']);
const RUN_CORE = new Set(['state.yaml', 'ledger.jsonl']); // appended or rewritten while a run lives; never touched
const MEDIA = /\.(png|jpe?g|gif|webp|webm|mp4|zip|gz|7z|har|trace)$/i;
const STAMP = /^\d{8}T\d{6}Z$/;
const STATE = ['local', 'compress-state.json'];

const key = (p) => { const r = path.resolve(p); return process.platform === 'win32' ? r.toLowerCase() : r; };
const isDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };

/** Every regular file under dir, symbolic links never followed; `skipDir(name)` prunes a folder. */
function walk(dir, skipDir = () => false, out = []) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isSymbolicLink()) continue;
    if (e.isDirectory()) { if (!skipDir(e.name)) walk(p, skipDir, out); } else if (e.isFile()) out.push(p);
  }
  return out;
}

const subdirs = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => path.join(d, e.name)); } catch { return []; } };

function runStatus(run) {
  try { return /^status:\s*["']?([\w-]+)/m.exec(fs.readFileSync(path.join(run, 'state.yaml'), 'utf8'))?.[1] ?? null; } catch { return null; }
}

/** Candidate files per class, before the cold filter. */
function sources({ home, vault, backups }) {
  const out = [];
  const add = (cls, files) => files.forEach((f) => out.push({ class: cls, path: f }));
  if (home) {
    add('transcripts', walk(path.join(home, '.claude', 'projects'), (n) => n === 'memory'));
    add('file-history', walk(path.join(home, '.claude', 'file-history')));
  }
  if (vault) {
    for (const project of subdirs(path.join(vault, 'projects'))) {
      for (const subject of subdirs(path.join(project, 'tickets'))) {
        for (const run of subdirs(path.join(subject, 'runs'))) {
          if (!CLOSED.has(runStatus(run))) continue;
          add('runs', walk(run).filter((f) => !(path.dirname(f) === run && RUN_CORE.has(path.basename(f)))));
        }
      }
    }
    add('evals', walk(path.join(vault, 'metrics', 'evals')));
  }
  if (backups) {
    for (const snap of subdirs(backups)) {
      if (STAMP.test(path.basename(snap)) && fs.existsSync(path.join(snap, 'manifest.json'))) add('backups', walk(snap));
    }
  }
  return out;
}

function readState(vault) {
  try { const s = JSON.parse(fs.readFileSync(path.join(vault, ...STATE), 'utf8')); if (s && typeof s.files === 'object') return s; } catch { /* none yet */ }
  return { version: 1, files: {} };
}

function writeState(vault, state) {
  const f = path.join(vault, ...STATE);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state));
  fs.renameSync(tmp, f);
}

/** Cold files not yet compressed, per class: { now, files: [{ class, path, size, mtimeMs }], totals }. */
export function scan({ home, vault, backups, now = Date.now(), days = 7, minBytes = 64 * 1024 }) {
  const done = vault ? readState(vault).files : {};
  const files = [];
  for (const c of sources({ home, vault, backups })) {
    if (MEDIA.test(c.path)) continue;
    let st;
    try { st = fs.statSync(c.path); } catch { continue; }
    if (st.size < minBytes || now - st.mtimeMs < days * DAY) continue;
    const d = done[key(c.path)];
    if (d && d.size === st.size && d.mtimeMs === st.mtimeMs) continue;
    files.push({ class: c.class, path: c.path, size: st.size, mtimeMs: st.mtimeMs });
  }
  const totals = {};
  for (const f of files) { const t = (totals[f.class] ??= { count: 0, bytes: 0 }); t.count += 1; t.bytes += f.size; }
  return { now, days, minBytes, files, totals };
}

function sha256File(f) {
  const h = crypto.createHash('sha256');
  const buf = Buffer.alloc(1 << 20);
  const fd = fs.openSync(f, 'r');
  try { let n; while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) h.update(n === buf.length ? buf : buf.subarray(0, n)); } finally { fs.closeSync(fd); }
  return h.digest('hex');
}

/** Why this OS cannot compress in place, or null on Windows. No other compressor stands in: the readers rely on every
 *  read returning the same bytes, which only the file system's own compression gives. */
export const unsupported = (platform = process.platform) => (platform === 'win32' ? null : `compression in place is not supported on this OS (${platform}): it needs Windows' compact.exe; C7 skipped, nothing changed`);

/** The real compressor: compact.exe with LZX, hidden. Windows only: elsewhere it carries `unsupported` and apply skips. */
export function compactCompressor({ platform = process.platform } = {}) {
  const why = unsupported(platform);
  return Object.assign((file) => {
    if (why) throw new Error('compression in place needs Windows (compact.exe)');
    // By full path: a bare name would let a compact.exe in the working folder run instead.
    const exe = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'compact.exe');
    const r = spawnSync(exe, ['/c', '/exe:lzx', file], { windowsHide: true, stdio: 'ignore', timeout: 300000 });
    if (r.error) throw r.error;
  }, { unsupported: why });
}

/** Compress the files of a scan. A file that changed or vanished since the scan is skipped; a file whose bytes differ
 *  after compression stops the run (it is not recorded). The state is saved even when the run stops. A compressor this
 *  OS lacks touches nothing, not even the state: { compressed: 0, unsupported }. */
export function apply({ map, vault, compressor = compactCompressor() }) {
  if (compressor.unsupported) return { compressed: 0, bytes: 0, skipped: [], unsupported: compressor.unsupported };
  const state = readState(vault);
  const skipped = [];
  let compressed = 0; let bytes = 0;
  try {
    for (const f of map.files) {
      let st;
      try { st = fs.statSync(f.path); } catch { skipped.push({ path: f.path, reason: 'gone' }); continue; }
      if (st.size !== f.size || st.mtimeMs !== f.mtimeMs) { skipped.push({ path: f.path, reason: 'changed since the scan' }); continue; }
      const before = sha256File(f.path);
      compressor(f.path);
      const after = sha256File(f.path);
      if (after !== before) throw new Error(`bytes changed after compression: ${f.path} (sha256 ${before} -> ${after})`);
      const now = fs.statSync(f.path);
      state.files[key(f.path)] = { class: f.class, size: now.size, mtimeMs: now.mtimeMs, sha256: after };
      compressed += 1; bytes += now.size;
    }
  } finally {
    // Files gone since (rotated snapshots, deleted transcripts) are forgotten, so the state does not grow forever.
    for (const k of Object.keys(state.files)) if (!fs.existsSync(k)) delete state.files[k];
    writeState(vault, state);
  }
  return { compressed, bytes, skipped };
}

const mb = (n) => `${(n / 1048576).toFixed(1)} MB`;
const freeBytes = (dir) => { try { const s = fs.statfsSync(dir); return s.bavail * s.bsize; } catch { return null; } };

function main(argv) {
  const [cmd, ...rest] = argv;
  const opt = (name, dflt) => { const i = rest.indexOf(name); return i >= 0 && rest[i + 1] !== undefined ? rest[i + 1] : dflt; };
  const vault = locateVault({ core: CORE }).vault;
  if (!vault || !isDir(path.join(vault, 'projects'))) { console.error(`compress: no Vault at ${vault}`); return 1; }
  const home = os.homedir();
  if (cmd === 'scan') {
    const days = Number(opt('--days', 7)); const minKb = Number(opt('--min-kb', 64));
    if (!(days >= 0) || !(minKb >= 0)) { console.error('compress: --days and --min-kb take a number of 0 or more'); return 2; }
    if (unsupported()) { // an empty map, so the playbook's apply step reads it and ends
      console.log(unsupported());
      if (opt('--out')) fs.writeFileSync(opt('--out'), JSON.stringify({ now: Date.now(), days, minBytes: minKb * 1024, files: [], totals: {}, unsupported: unsupported() }));
      return 0;
    }
    const r = scan({ home, vault, backups: resolveDest(), days, minBytes: minKb * 1024 });
    for (const [c, t] of Object.entries(r.totals).sort()) console.log(`${c}: ${t.count} files, ${mb(t.bytes)}`);
    if (!r.files.length) console.log('nothing cold left to compress');
    const out = opt('--out');
    if (out) { fs.writeFileSync(out, JSON.stringify(r)); console.log(`map: ${path.resolve(out)}`); }
    return 0;
  }
  if (cmd === 'apply') {
    const m = opt('--map');
    if (!m) { console.error('compress: apply needs --map <map.json> from scan'); return 2; }
    const map = JSON.parse(fs.readFileSync(m, 'utf8'));
    if (unsupported()) { console.log(unsupported()); return 0; }
    const free0 = freeBytes(home);
    const r = apply({ map, vault });
    const free1 = freeBytes(home);
    console.log(`compressed ${r.compressed} files (${mb(r.bytes)} of data), skipped ${r.skipped.length}; free space on ${path.parse(home).root} grew by about ${free0 === null ? '?' : mb(free1 - free0)}`);
    for (const s of r.skipped) console.log(`skipped ${s.path}: ${s.reason}`);
    return 0;
  }
  if (cmd === 'status') {
    const by = {};
    for (const v of Object.values(readState(vault).files)) { const t = (by[v.class] ??= { count: 0, bytes: 0 }); t.count += 1; t.bytes += v.size; }
    const rows = Object.entries(by).sort();
    console.log(rows.length ? rows.map(([c, t]) => `${c}: ${t.count} files, ${mb(t.bytes)} of data`).join('\n') : 'nothing compressed yet');
    return 0;
  }
  console.error('usage: compress.mjs scan [--days 7] [--min-kb 64] [--out <map.json>] | apply --map <map.json> | status');
  return 2;
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error(`compress: ${e.message}`); process.exitCode = 1; }
}

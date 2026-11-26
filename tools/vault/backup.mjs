#!/usr/bin/env node
// vault-backup: local, dated snapshots of the Vault's record of work, outside the Vault. Node >= 24, no dependencies.
// The record of work (tickets, digests, runs, ledgers, sheets, inbox, learnings) is git-ignored by design (LC-23), so
// git never holds it; this keeps copies of it. A snapshot on the same disk survives a bad deletion or a corrupted file,
// not a disk failure: point the destination at another disk to cover that.
//   node backup.mjs run [--dest <dir>] [--keep 14] [--min-hours 0]   make a snapshot now, print one line
//   node backup.mjs status [--dest <dir>]                            print the newest snapshot and the count
// Manual only, by the owner's choice: no hook or schedule runs it; /housekeeping makes one each run.
// Destination: $EOS_VAULT_BACKUP, else the first line of <Core>/local/backup.path (git-ignored), else
// ~/eos-vault-backups; never inside the Vault. Each snapshot is <dest>/<YYYYMMDDTHHMMSSZ>/ with the files at their Vault
// paths and manifest.json (path, size, sha256 per file). It is written as .<stamp>.partial and renamed when complete.
// Rotation keeps the newest --keep snapshots and removes only folders this tool made (stamp name and manifest.json).
// Incremental (plan 022): a file unchanged since the newest snapshot is a hard link to its copy there, so --keep
// snapshots cost about one plus the changes. Never edit a file inside a snapshot: its links share the bytes.
// Restore: copy the snapshot's files back to the same paths in the Vault; check them against manifest.json.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { locateVault } from '../lib/locate.mjs';

const CORE = path.resolve(import.meta.dirname, '..', '..');
const H = 3600000;
const STAMP = /^\d{8}T\d{6}Z$/;
const PARTIAL = /^\.(\d{8}T\d{6}Z)\.partial$/;

// The record of work, by Vault path. A path not listed here is not copied: regenerable output (metrics/evals,
// local/fixtures) stays out on purpose.
const DIRS = ['projects', 'inbox', 'os-plan', 'hooks', 'metrics/logs', 'metrics/reports', 'metrics/history', 'local/backups'];
const FILES = ['promotion-queue.md', '.gitignore', '.ignore', '.gitattributes', '.gitleaks.toml',
  'local/run-log-cursor.json', 'local/run-log-errors.log', 'local/roots.yaml', 'local/terms.txt', 'local/core.path'];
// Never copied, at any depth: browser sessions and credentials, test output, half-written files, git internals, an e2e
// kit's installed dependencies and any .env file (plan 067).
const SKIP_DIR = new Set(['.auth', 'test-results', '.git', 'node_modules']);
const SKIP_FILE = [/storageState/i, /\.tmp$/i, /\.partial$/i, /^\.env/i];

const stampOf = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z').replace(/[-:]/g, '');
const msOf = (stamp) => Date.parse(stamp.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/, '$1-$2-$3T$4:$5:$6Z'));
const norm = (p) => { const r = path.resolve(p); return process.platform === 'win32' ? r.toLowerCase() : r; };
const inside = (child, parent) => { const rel = path.relative(norm(parent), norm(child)); return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel)); };

/** Where snapshots go: $EOS_VAULT_BACKUP, else <core>/local/backup.path, else <home>/eos-vault-backups. */
export function resolveDest({ env = process.env, core = CORE, home = os.homedir() } = {}) {
  if (env.EOS_VAULT_BACKUP && env.EOS_VAULT_BACKUP.trim()) return path.resolve(env.EOS_VAULT_BACKUP.trim());
  try {
    const line = fs.readFileSync(path.join(core, 'local', 'backup.path'), 'utf8').split(/\r?\n/).map((s) => s.trim()).find(Boolean);
    if (line) return path.resolve(line);
  } catch { /* fall through */ }
  return path.join(home, 'eos-vault-backups');
}

/** The Vault files a snapshot copies, as Vault-relative POSIX paths, sorted. Symbolic links are never followed. */
export function selectFiles(vault) {
  const out = [];
  const walk = (rel) => {
    let entries;
    try { entries = fs.readdirSync(path.join(vault, ...rel.split('/')), { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const r = `${rel}/${e.name}`;
      if (e.isSymbolicLink()) continue;
      if (e.isDirectory()) { if (!SKIP_DIR.has(e.name)) walk(r); } else if (e.isFile() && !SKIP_FILE.some((re) => re.test(e.name))) out.push(r);
    }
  };
  for (const d of DIRS) walk(d);
  for (const f of FILES) { try { if (fs.lstatSync(path.join(vault, ...f.split('/'))).isFile()) out.push(f); } catch { /* absent */ } }
  return [...new Set(out)].sort();
}

/** Complete snapshots in dest, oldest first: stamp-named folders that hold a manifest.json. */
function snapshots(dest) {
  let names = [];
  try { names = fs.readdirSync(dest); } catch { return []; }
  return names.filter((n) => STAMP.test(n) && fs.existsSync(path.join(dest, n, 'manifest.json'))).sort();
}

/** Make a snapshot unless the newest is younger than minHours; then keep the newest `keep`. */
export function snapshot({ vault, dest, now = Date.now(), keep = 14, minHours = 0 }) {
  if (!vault || !fs.existsSync(path.join(vault, 'projects'))) throw new Error(`no Vault at ${vault}`);
  if (inside(dest, vault)) throw new Error('the backup destination is inside the Vault');
  const have = snapshots(dest);
  const newest = have.at(-1);
  const stamp = stampOf(now);
  if ((newest && now - msOf(newest) < minHours * H) || have.includes(stamp)) return { status: 'fresh', stamp: newest, files: 0, bytes: 0, removed: [] };

  const part = path.join(dest, `.${stamp}.partial`);
  fs.rmSync(part, { recursive: true, force: true });
  // Incremental (plan 022): a file whose size and sha256 match the newest snapshot's manifest is hard-linked to that
  // snapshot's copy instead of written again. Snapshots are never edited, so the shared copy is safe; rotation removes
  // a link, never the other snapshots' data. A link that fails falls back to a copy.
  let prev = new Map();
  if (newest) {
    try { prev = new Map(JSON.parse(fs.readFileSync(path.join(dest, newest, 'manifest.json'), 'utf8')).files.map((f) => [f.path, f])); } catch { /* no usable manifest: copy all */ }
  }
  const files = [];
  let bytes = 0; let linked = 0;
  for (const rel of selectFiles(vault)) {
    const buf = fs.readFileSync(path.join(vault, ...rel.split('/')));
    const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
    const to = path.join(part, ...rel.split('/'));
    fs.mkdirSync(path.dirname(to), { recursive: true });
    const p = prev.get(rel);
    const from = p && p.size === buf.length && p.sha256 === sha256 ? path.join(dest, newest, ...rel.split('/')) : null;
    let isLink = false;
    // The previous copy is hashed before it is shared: a damaged copy is never linked into a new snapshot.
    if (from) { try { if (crypto.createHash('sha256').update(fs.readFileSync(from)).digest('hex') === sha256) { fs.linkSync(from, to); isLink = true; } } catch { /* copy below */ } }
    if (!isLink) fs.writeFileSync(to, buf, { flag: 'wx' }); // never through an existing link into an older snapshot
    if (fs.statSync(to).size !== buf.length) throw new Error(`short write: ${rel}`);
    files.push({ path: rel, size: buf.length, sha256 });
    bytes += buf.length; if (isLink) linked += 1;
  }
  fs.writeFileSync(path.join(part, 'manifest.json'), JSON.stringify({ tool: 'eos-vault-backup', version: 1, created: new Date(now).toISOString(), vault, bytes, files }, null, 1));
  fs.renameSync(part, path.join(dest, stamp));

  // Rotation: only this tool's own folders, never anything else in dest.
  const removed = [];
  for (const old of snapshots(dest).slice(0, -Math.max(1, keep))) { fs.rmSync(path.join(dest, old), { recursive: true, force: true }); removed.push(old); }
  for (const n of fs.readdirSync(dest)) {
    const m = PARTIAL.exec(n);
    if (m && m[1] !== stamp && now - msOf(m[1]) > 24 * H) { fs.rmSync(path.join(dest, n), { recursive: true, force: true }); removed.push(n); }
  }
  return { status: 'made', stamp, files: files.length, bytes, linked, removed };
}

/** The newest snapshot (stamp, files, bytes) and how many there are. */
export function status({ dest }) {
  const have = snapshots(dest);
  const newest = have.at(-1);
  if (!newest) return { dest, count: 0, latest: null };
  let m = {};
  try { m = JSON.parse(fs.readFileSync(path.join(dest, newest, 'manifest.json'), 'utf8')); } catch { /* unreadable */ }
  return { dest, count: have.length, latest: { stamp: newest, files: Array.isArray(m.files) ? m.files.length : 0, bytes: Number(m.bytes) || 0 } };
}

const mb = (n) => `${(n / 1048576).toFixed(1)} MB`;

function main(argv) {
  const [cmd, ...rest] = argv;
  const opt = (name, dflt) => { const i = rest.indexOf(name); return i >= 0 && rest[i + 1] !== undefined ? rest[i + 1] : dflt; };
  const vault = locateVault({ core: CORE }).vault;
  const dest = opt('--dest') ? path.resolve(opt('--dest')) : resolveDest();
  if (cmd === 'status') {
    const s = status({ dest });
    console.log(s.latest ? `newest ${s.latest.stamp}: ${s.latest.files} files, ${mb(s.latest.bytes)}; ${s.count} snapshot(s) in ${dest}` : `no snapshot in ${dest}`);
    return 0;
  }
  if (cmd === 'run') {
    const r = snapshot({ vault, dest, keep: Number(opt('--keep', 14)), minHours: Number(opt('--min-hours', 0)) });
    console.log(r.status === 'made' ? `made ${r.stamp}: ${r.files} files, ${mb(r.bytes)} in ${dest} (${r.linked} unchanged, linked to the previous snapshot); removed ${r.removed.length}` : `fresh: newest ${r.stamp} is under --min-hours`);
    return 0;
  }
  console.error('usage: backup.mjs run [--dest <dir>] [--keep N] [--min-hours H] | status [--dest <dir>]');
  return 2;
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error(`vault-backup: ${e.message}`); process.exitCode = 1; }
}

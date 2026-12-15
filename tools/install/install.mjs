#!/usr/bin/env node
// install: engineering-os installed in a repository, and its one-command update (plan 091). Node, no dependencies.
//   node install.mjs install --from <Core checkout | git URL | pack folder> [--channel stable|beta] [--root <repo>] [--dry-run] [--force]
//   node install.mjs update  [--from <...>] [--channel ...] [--root <repo>] [--dry-run] [--check] [--force]
//   node install.mjs status  [--root <repo>]
// A pack (tools/install/pack.mjs) is the skills, agent types, runtime tools and team rules laid out for a repository:
// `.claude/skills/`, `.claude/agents/` and `.eos/core/`. `.eos/install.json` lists every installed file with its sha256, so
// an update touches only what it installed: a file edited locally is reported and kept (`--force` replaces it), a file the
// new version dropped is removed only when unedited, a skill of a team that has the same name is never overwritten. Hooks
// and deny rules are merged into `.claude/settings.json` by ownership (a hook whose command runs `.eos/core/tools/` is the
// install's; every other key stays). Nothing is committed or pushed: the working tree changes, the team reviews the diff.
// Run from a Core checkout, `--from` defaults to that checkout; from the repository's own `.eos/core`, to the manifest's source.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mergeSettings, settingsFor } from '../init/init.mjs';

export const MANIFEST = '.eos/install.json';
export const FORMAT = 1;
const HERE = path.resolve(import.meta.dirname, '..', '..');

export class InstallStop extends Error {
  constructor(message, code = 1) { super(message); this.name = 'InstallStop'; this.code = code; }
}

const slash = (p) => p.split(path.sep).join('/');
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
/** sha256 of a file's content with line endings normalised (a checkout with autocrlf must not look edited); binaries raw. */
export function hashOf(buf) {
  const raw = buf.includes(0) ? buf : Buffer.from(buf.toString('utf8').replace(/\r\n/g, '\n'), 'utf8');
  return crypto.createHash('sha256').update(raw).digest('hex');
}
const readIf = (file) => (fs.existsSync(file) ? fs.readFileSync(file) : null);
const gitOut = (cwd, ...args) => {
  try { return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }).trim(); } catch { return ''; }
};
const semver = (v) => String(v).split('.').map((n) => Number.parseInt(n, 10) || 0);
const older = (a, b) => { const x = semver(a); const y = semver(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i]; return false; };

// --- packs -------------------------------------------------------------------------------------------------------------------
/** A pack folder (`pack.json` and `files/`) read into memory; each file's hash is checked against the list. */
export function readPackDir(dir) {
  let meta;
  try { meta = JSON.parse(fs.readFileSync(path.join(dir, 'pack.json'), 'utf8')); } catch (e) { throw new InstallStop(`${dir}: pack.json cannot be read (${e.message})`); }
  if (meta.format !== FORMAT) throw new InstallStop(`the pack is format ${meta.format}, this installer reads format ${FORMAT}: run the installer of the source itself (node <source>/tools/install/install.mjs update --root <repository>)`);
  const files = new Map();
  for (const f of meta.files) {
    checkPath(f.path);
    const buf = readIf(path.join(dir, 'files', ...f.path.split('/')));
    if (buf === null) throw new InstallStop(`${dir}: pack file ${f.path} is missing`);
    if (hashOf(buf) !== f.sha256) throw new InstallStop(`${dir}: pack file ${f.path} does not match its hash`);
    files.set(f.path, buf);
  }
  return { format: meta.format, version: meta.version, rev: meta.rev ?? '', files, hooks: meta.hooks ?? {} };
}

const GIT_URL = /^(https?:\/\/|ssh:\/\/|git@|file:\/\/)/;
/** Where a source comes from: a git URL (or `<org>/<repo>` on GitHub), else a folder. */
export function classifySource(from) {
  if (GIT_URL.test(from)) return { kind: 'git', url: from };
  if (!fs.existsSync(from) && /^[\w.-]+\/[\w.-]+$/.test(from)) return { kind: 'git', url: `https://github.com/${from}.git` };
  if (fs.existsSync(from) && fs.statSync(from).isDirectory()) return { kind: 'dir', dir: path.resolve(from) };
  throw new InstallStop(`--from ${from}: not a folder, a git URL or <org>/<repo>`, 2);
}

/** The pack of a source: a pack folder, a Core checkout (built through its own tools/install/pack.mjs) or a git repository
 *  holding either at the channel's ref (`stable` is the tag `stable`, `beta` is `main`). */
export function loadPack({ from, channel = 'stable' }) {
  const src = classifySource(from);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-install-'));
  try {
    let dir = src.dir;
    if (src.kind === 'git') {
      dir = path.join(tmp, 'src');
      try { execFileSync('git', ['clone', '--quiet', '--depth', '1', '--branch', channel === 'beta' ? 'main' : 'stable', src.url, dir], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true }); }
      catch (e) { throw new InstallStop(`cannot fetch ${src.url} at the ${channel} channel (${channel === 'beta' ? 'branch main' : 'tag stable'}): ${String(e.stderr ?? e.message).trim().split('\n').pop()}`); }
    }
    if (fs.existsSync(path.join(dir, 'pack.json'))) return readPackDir(dir);
    const packer = path.join(dir, 'tools', 'install', 'pack.mjs');
    if (!fs.existsSync(packer)) throw new InstallStop(`${from} holds neither pack.json nor tools/install/pack.mjs: it is not an engineering-os source`);
    const out = path.join(tmp, 'pack');
    try { execFileSync(process.execPath, [packer, '--out', out], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }); }
    catch (e) { throw new InstallStop(`the source's pack build failed: ${String(e.stderr || e.message).trim().split('\n').slice(-3).join(' | ')}`); }
    return readPackDir(out);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// --- applying a pack ---------------------------------------------------------------------------------------------------------
export const readManifest = (root) => {
  const buf = readIf(path.join(root, MANIFEST));
  if (buf === null) return null;
  try { const m = JSON.parse(buf.toString('utf8')); if (!isObj(m) || !isObj(m.files)) throw new Error('no files map'); return m; }
  catch (e) { throw new InstallStop(`${MANIFEST} cannot be read (${e.message}); fix or remove it first`); }
};

/** A path a pack or manifest may name: under `.claude/skills/`, `.claude/agents/` or `.eos/core/`, relative, forward slashes, no `..`. */
const ALLOWED = /^(\.claude\/skills\/|\.claude\/agents\/|\.eos\/core\/)[^]+$/;
export function checkPath(p) {
  if (typeof p !== 'string' || !ALLOWED.test(p) || p.includes('\\') || /^[A-Za-z]:/.test(p) || p.split('/').some((s) => s === '' || s === '.' || s === '..')) {
    throw new InstallStop(`unsafe path ${JSON.stringify(p)} in the install: only relative paths under .claude/skills/, .claude/agents/ and .eos/core/ are installed`);
  }
}
/** No folder between the repository root and `abs` (nor `abs` itself) may be a link: a link could lead a write outside it. */
function noLink(root, abs) {
  let cur = root;
  for (const seg of path.relative(root, abs).split(path.sep)) {
    cur = path.join(cur, seg);
    let st; try { st = fs.lstatSync(cur); } catch { return; }
    if (st.isSymbolicLink()) throw new InstallStop(`${slash(path.relative(root, cur))} is a link: the install writes no file through one`);
  }
}
/** JSON text with object keys sorted, so two settings files that differ only in key order compare equal (arrays keep their order). */
const canon = (v) => JSON.stringify(v, (_, x) => (isObj(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
const ownedHook =(h) => String(h?.command ?? '').startsWith('node "$CLAUDE_PROJECT_DIR/.eos/core/tools/');
const lf = (s) => s.replace(/\r\n/g, '\n');
/** Every file under `dir` (relative posix paths); empty when it does not exist. */
function filesUnder(root, dir) {
  const out = [];
  const walk = (rel) => { for (const e of fs.readdirSync(path.join(root, ...rel.split('/')), { withFileTypes: true })) { const r = `${rel}/${e.name}`; if (e.isDirectory()) walk(r); else out.push(r); } };
  if (fs.existsSync(path.join(root, ...dir.split('/')))) walk(dir.replace(/\/$/, ''));
  return out;
}

function settingsPlan(root, pack) {
  const file = path.join(root, '.claude', 'settings.json');
  const text = readIf(file)?.toString('utf8') ?? null;
  let cur = {};
  if (text !== null) {
    try { cur = JSON.parse(text); } catch (e) { throw new InstallStop(`.claude/settings.json is not valid JSON (${e.message}); the install will not touch it`); }
    if (!isObj(cur)) throw new InstallStop('.claude/settings.json is not a JSON object; the install will not touch it');
  }
  const { hooks: curHooks, ...rest } = cur;
  const next = mergeSettings(rest, settingsFor({}));
  const hooks = {};
  // The install's own hooks are replaced one by one; a team hook that shares an entry with one stays, and so does an entry of the team's.
  for (const [event, entries] of Object.entries(curHooks ?? {})) {
    const keep = [];
    for (const e of Array.isArray(entries) ? entries : []) {
      const hs = Array.isArray(e?.hooks) ? e.hooks : null;
      if (!hs || !hs.some(ownedHook)) { keep.push(e); continue; }
      const mine = hs.filter((h) => !ownedHook(h));
      if (mine.length) keep.push({ ...e, hooks: mine });
    }
    if (keep.length) hooks[event] = keep;
  }
  for (const [event, cmds] of Object.entries(pack.hooks)) hooks[event] = [...(hooks[event] ?? []), ...cmds.map((command) => ({ hooks: [{ type: 'command', command }] }))];
  const body = { ...next, hooks };
  // Key order: the user's keys first, as they were, then the keys the install added.
  const ordered = {};
  for (const k of Object.keys(cur)) if (k in body) ordered[k] = body[k];
  for (const k of Object.keys(body)) if (!(k in ordered)) ordered[k] = body[k];
  const content = `${JSON.stringify(ordered, null, 2)}\n`;
  // Compared as JSON, so a checkout with other line endings or indentation is not a change.
  return { rel: '.claude/settings.json', content, status: text === null ? 'create' : canon(cur) === canon(ordered) ? 'unchanged' : 'update' };
}

/** Plan and (unless `dryRun`) apply a pack to the repository at `root`. Returns { from, to, actions, conflicts, blocked, changed }.
 *  `actions` are { path, status } with status create | update | unchanged | remove | kept (edited locally or not ours, left) |
 *  blocked (a team skill of the same name, left) | restore (deleted locally, written again). */
export function applyPack({ pack, root, dryRun = false, force = false, channel = 'stable', source = 'local' }) {
  for (const p of pack.files.keys()) checkPath(p);
  const manifest = readManifest(root);
  const old = manifest?.files ?? {};
  for (const p of Object.keys(old)) checkPath(p);
  if (manifest && older(pack.version, manifest.version) && !force) throw new InstallStop(`the source is version ${pack.version}, older than the installed ${manifest.version}; --force installs it anyway`);
  const st = settingsPlan(root, pack); // first: an unreadable settings file stops the install before any write
  const actions = []; const conflicts = [];
  const files = {};
  // A team skill of the same name, not installed by this manifest, is never touched: the whole skill is skipped. It is ours
  // only when every file it holds is a file of the pack, byte for byte (a reinstall after the manifest was lost).
  const blocked = new Set();
  for (const p of pack.files.keys()) {
    const m = /^\.claude\/skills\/([^/]+)\/SKILL\.md$/.exec(p);
    if (!m || p in old || readIf(path.join(root, p)) === null) continue;
    const dir = `.claude/skills/${m[1]}/`;
    const same = filesUnder(root, dir).every((f) => pack.files.has(f) && hashOf(fs.readFileSync(path.join(root, ...f.split('/')))) === hashOf(pack.files.get(f)));
    if (!same) blocked.add(dir);
  }
  for (const [p, buf] of pack.files) {
    const next = hashOf(buf);
    const abs = path.join(root, ...p.split('/'));
    if ([...blocked].some((b) => p.startsWith(b))) { actions.push({ path: p, status: 'blocked' }); continue; }
    noLink(root, abs);
    const disk = readIf(abs);
    const cur = disk === null ? null : hashOf(disk);
    const was = old[p];
    let status;
    if (cur === null) status = was === undefined ? 'create' : 'restore';
    else if (cur === next) status = 'unchanged';
    else if (was !== undefined && cur === was) status = 'update';
    else status = force ? 'update' : 'kept';
    if (status === 'kept') {
      conflicts.push({ path: p, why: was === undefined ? 'a file that is not the install\'s is at this path' : 'edited locally since the install' });
      if (was !== undefined) files[p] = was; // a file that was never ours stays out of the manifest, so no later run adopts it
      actions.push({ path: p, status });
      continue;
    }
    files[p] = next;
    actions.push({ path: p, status });
    if (!dryRun && status !== 'unchanged') { fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.writeFileSync(abs, buf); }
  }
  for (const [p, was] of Object.entries(old)) {
    if (pack.files.has(p)) continue;
    const abs = path.join(root, ...p.split('/'));
    noLink(root, abs);
    const disk = readIf(abs);
    if (disk === null) { actions.push({ path: p, status: 'unchanged' }); continue; }
    if (hashOf(disk) === was) {
      actions.push({ path: p, status: 'remove' });
      if (!dryRun) { fs.rmSync(abs, { force: true }); for (let d = path.dirname(abs); d.startsWith(root) && d !== root; d = path.dirname(d)) { if (fs.readdirSync(d).length) break; fs.rmdirSync(d); } }
    } else { conflicts.push({ path: p, why: 'no longer shipped, but edited locally: now yours' }); actions.push({ path: p, status: 'kept' }); }
  }
  actions.push({ path: st.rel, status: st.status });
  if (!dryRun && st.status !== 'unchanged') { const abs = path.join(root, '.claude', 'settings.json'); fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.writeFileSync(abs, st.content); }
  const next = { format: FORMAT, version: pack.version, rev: pack.rev, channel, source, files: Object.fromEntries(Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1))) };
  const text = `${JSON.stringify(next, null, 2)}\n`;
  const mState = (readIf(path.join(root, MANIFEST))?.toString('utf8') ?? null) !== null && lf(readIf(path.join(root, MANIFEST)).toString('utf8')) === text ? 'unchanged' : manifest ? 'update' : 'create';
  actions.push({ path: MANIFEST, status: mState });
  if (!dryRun && mState !== 'unchanged') { const abs = path.join(root, MANIFEST); fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.writeFileSync(abs, text); }
  const changed = actions.filter((a) => !['unchanged', 'kept', 'blocked'].includes(a.status) && a.path !== MANIFEST).length;
  return { from: manifest?.version ?? null, to: pack.version, actions, conflicts, blocked: [...blocked], changed };
}

// --- command line ------------------------------------------------------------------------------------------------------------
const USAGE = 'usage: node install.mjs install|update|status [--from <Core checkout|git URL|pack folder>] [--channel stable|beta] [--root <repository>] [--dry-run] [--check] [--force]';
const repoRoot = (cwd) => { const top = gitOut(cwd, 'rev-parse', '--show-toplevel'); if (!top) throw new InstallStop(`${cwd} is not inside a git repository`, 2); return path.resolve(top); };

/** A source recorded in the manifest: a git URL, else `local` (a path of one machine is not written to a committed file). */
export const sourceLabel = (from) => { const s = classifySource(from); return s.kind === 'git' ? s.url : 'local'; };

export function run(argv, { cwd = process.cwd(), out = (s) => console.log(s), core = HERE } = {}) {
  const [cmd, ...rest] = argv;
  if (!['install', 'update', 'status'].includes(cmd)) throw new InstallStop(USAGE, 2);
  const o = {};
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a === '--dry-run' || a === '--check' || a === '--force') o[a.slice(2).replace('-', '')] = true;
    else if (['--from', '--channel', '--root'].includes(a) && rest[i + 1] !== undefined) o[a.slice(2)] = rest[++i];
    else throw new InstallStop(`unknown or incomplete argument ${a}\n${USAGE}`, 2);
  }
  if (o.channel !== undefined && !['stable', 'beta'].includes(o.channel)) throw new InstallStop('--channel must be stable or beta', 2);
  const root = o.root ? path.resolve(o.root) : repoRoot(cwd);
  const manifest = readManifest(root);
  if (cmd === 'status') {
    if (!manifest) { out('engineering-os is not installed in this repository (no .eos/install.json)'); return 1; }
    out(`engineering-os ${manifest.version} (${manifest.rev || 'no rev'}), channel ${manifest.channel}, source ${manifest.source}, ${Object.keys(manifest.files).length} files`);
    return 0;
  }
  if (cmd === 'update' && !manifest) throw new InstallStop('engineering-os is not installed here (no .eos/install.json): run install first');
  const channel = o.channel ?? manifest?.channel ?? 'stable';
  let from = o.from;
  if (!from) {
    if (fs.existsSync(path.join(core, 'tools', 'install', 'pack.mjs'))) from = core; // run from a Core checkout
    else if (manifest && manifest.source !== 'local') from = manifest.source;
    else throw new InstallStop('--from is needed: a Core checkout, a git URL or a pack folder (the install recorded no git source). A Core checkout can also run its own installer: node <core>/tools/install/install.mjs update --root <repository>', 2);
  }
  const pack = loadPack({ from, channel });
  const r = applyPack({ pack, root, dryRun: !!(o.dryrun || o.check), force: !!o.force, channel, source: manifest && !o.from ? manifest.source : sourceLabel(from) });
  const verb = { create: 'create', update: 'update', remove: 'remove', restore: 'restore', kept: 'kept', blocked: 'blocked' };
  const shown = r.actions.filter((a) => a.status !== 'unchanged' && !(a.path.startsWith('.claude/skills/') || a.path.startsWith('.claude/agents/') || a.path.startsWith('.eos/core/')) || ['kept', 'blocked'].includes(a.status));
  const counts = {}; for (const a of r.actions) counts[a.status] = (counts[a.status] ?? 0) + 1;
  out(`engineering-os ${r.from ? `${r.from} -> ${r.to}` : `${r.to} (new install)`} in ${slash(root)}${o.dryrun || o.check ? ': dry run, nothing written' : ''}`);
  out(`  ${Object.entries(counts).map(([k, n]) => `${n} ${k}`).join(', ')}`);
  for (const a of shown) out(`  ${(verb[a.status] ?? a.status).padEnd(8)} ${a.path}`);
  for (const c of r.conflicts) out(`  conflict ${c.path}: ${c.why}${o.force ? '' : ' (--force replaces it)'}`);
  for (const b of r.blocked) out(`  blocked  ${b}: a skill of that name already exists here and is not engineering-os's; rename or remove it, then run again`);
  if (!o.dryrun && !o.check && r.changed) out('Review the diff, then commit it on a branch and open a pull request: .eos/ and .claude/ need the CODEOWNERS review. Nothing was committed or pushed.');
  // This process runs the installer it loaded; when the update replaced that installer, its settings merge is the old one
  // (plan 093: the Write(path) rules an older merge never drops). A second run is the new installer, and changes only that.
  const self = ['.eos/core/tools/install/install.mjs', '.eos/core/tools/init/init.mjs'];
  const installedCopy = path.resolve(core) === path.resolve(root, '.eos', 'core');
  if (!o.dryrun && !o.check && installedCopy && r.actions.some((a) => self.includes(a.path) && ['update', 'create', 'restore'].includes(a.status))) {
    out('The installer itself changed in this update: run the same command once more, so its new version writes the settings.');
  }
  if (o.check) return r.changed || r.conflicts.length || r.blocked.length ? 1 : 0;
  return r.conflicts.length || r.blocked.length ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  try { process.exitCode = run(process.argv.slice(2)); } catch (e) {
    if (!(e instanceof InstallStop)) throw e;
    console.error(`install: ${e.message}`); process.exitCode = e.code;
  }
}

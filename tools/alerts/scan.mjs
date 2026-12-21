#!/usr/bin/env node
// The scan and the acts of /alert-resolution: what the cockpit alerts on, and what is left on this machine that it cannot
// see, each with its proof already worked out. The proofs live here, in tested code, because a kill or a removal must not
// rest on a model's judgment on the day.
//   node tools/alerts/scan.mjs scan [--out <map.json>]                  prints a summary; the full list goes to the map
//   node tools/alerts/scan.mjs act --map <map.json> --items a,b [--yes] [--dry-run]
// Every act checks its proof again first. An item the owner must answer needs --yes; a `keep` is never acted on.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { parse } from '../lib/yaml-subset.mjs';
import { childRepos, locateVault } from '../lib/locate.mjs';
import { readMachineList, absentNote } from '../lib/machine-lists.mjs';

const CORE = path.resolve(import.meta.dirname, '..', '..');
const ORPHAN_MIN = 60; // a process younger than this may be a suite between its parents; the audit's burst of test workers lived minutes
const IDLE_MIN = 60; // an open tab idle for less than this may simply be between two owner turns
const RECENT_DAYS = 1; // a worktree touched this recently may still be looked at
const START_SLACK_MS = 2 * 60000; // a ledger line is written just after its process starts…
const START_EARLY_MS = 30 * 60000; // …or some time after, when recorded late
const MAP_MAX_MIN = 60; // an answer applies to what the owner was shown: past this, a run may have opened on it, so scan again

const ROUTES = {
  'ALR-WORKTREE': 'worktrees', 'ALR-PROCESS': 'processes',
  'ALR-STALE': 'stale-runs', 'ALR-STUCK': 'stale-runs', 'ALR-LEDGER': 'stale-runs',
  'ALR-BUDGET': 'report', 'ALR-WAITING': 'report',
  'ALR-NOCHECK': 'skip', 'ALR-FRICTION': 'skip', 'ALR-UNFILED': 'skip', 'ALR-TIER': 'skip',
};

/** A tab that finished its turn and waits for nobody: no owner's answer pending, no background job still running. */
export const isParked = (s) => s?.status === 'idle' && s?.waits === false && !(s?.background ?? []).length;

/** Which process handles an alert; one nobody wrote a process for goes to investigation. */
export function routeOf(alert, session) {
  if (alert.id === 'ALR-RED' || alert.id === 'ALR-AGENT') return session?.live ? 'report' : 'investigate';
  if (alert.id === 'ALR-CONTEXT') return isParked(session) ? 'idle-sessions' : 'report';
  return ROUTES[alert.id] ?? 'investigate';
}

const at = (t) => (typeof t === 'number' ? t : Date.parse(t));

/** Minutes since a time the registry stores as a number and a digest as a date; 0 when it is unknown. */
export const idleMinutes = (since, now) => { const t = at(since); return Number.isFinite(t) ? Math.round((now - t) / 60000) : 0; };

const WEAK = new Set(['dev', 'server', 'port', 'the', 'and', 'for', 'full', 'suite', 'run', 'with', 'fix', 'worktree', 'baseline', 'start', 'node', 'npm', 'npx',
  'users', 'projects', 'appdata', 'local', 'temp', 'tmp', 'program', 'files', 'windows', 'bin', 'src', 'lib', 'tools', 'scripts', 'exe']); // said by any path
WEAK.add('claude'); WEAK.add(os.userInfo().username.toLowerCase()); // every path under the profile says these
// The folder at a drive's root is said by every path under it, so it tells no command from another.
const withoutRootFolder = (s) => slashed(s).replace(/(^|[\s"'=;])[a-z]:\/[^/\s"']+(?=\/)/g, '$1');
const allWordsOf = (s) => withoutRootFolder(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !/^\d+$/.test(w));
/** The words that can tell one command from another; a command with only common words (`npm run dev`) is compared on those. */
const wordsOf = (s) => { const all = allWordsOf(s); const strong = all.filter((w) => !WEAK.has(w)); return strong.length ? strong : all; };

/** A process a ledger says was started and never stopped. proc: its row now, or null when the PID is gone.
 *  sessionLive: a live session holds it (true), none does (false), or nobody can tell (null): only false allows acting alone. */
export function proveRegistered(entry, proc, { sessionLive = null } = {}) {
  if (entry.pid != null && !proc) return { verdict: 'mark-stopped', why: 'the PID is gone' };
  if (sessionLive === true) return { verdict: 'keep', why: 'a live session holds it' };
  if (entry.pid == null) return sessionLive === false ? { verdict: 'mark-stopped', why: 'a harness job; its session is gone' } : { verdict: 'ask', why: 'a harness job, and nobody can say whose' };
  if (sessionLive !== false) return { verdict: 'ask', why: 'nobody can say which session started it' };
  const ts = at(entry.ts);
  if (!Number.isFinite(ts)) return { verdict: 'ask', why: 'the ledger time cannot be read' };
  if (proc.startedMs > ts + START_SLACK_MS || proc.startedMs < ts - START_EARLY_MS) return { verdict: 'ask', why: 'PID reused: this process started at another time than the ledger says' };
  const cmd = proc.cmd.toLowerCase();
  if (!wordsOf(entry.command).some((w) => cmd.includes(w))) return { verdict: 'ask', why: `PID reused: ${proc.name} does not match "${String(entry.command).slice(0, 50)}"` };
  return { verdict: 'stop', why: 'same PID, start time and command as the ledger' };
}

// Core knows this runtime's process and a headless-browser command line; the images, folders and files of a machine's own tools
// (the owner's editor and shell, other runtimes, a browser's cache folder, rebuilt folders, a workspace tool's file) are rows of
// <Vault>/local/scan-signatures.txt: `ownerapp`, `devimage` (image-name regexes), `devbrowser` (command-line regex), `rebuilt`
// (folder names joined by |), `workspace` (a file extension). Without the list the first scan says so once.
const SIG = { ownerapp: [], devimage: [], devbrowser: [], rebuilt: [], rebuiltfile: [], workspace: [] };
let SIG_ABSENT = null;
let NO_GUARD = null;
/** The machine's rows from the text of its list (null: absent); a bad row is skipped. SAFETY: the `ownerapp` rows are the guard
 *  that keeps the owner's editor, shell and OS services (and what they started) out of the stop list; without them the scanner
 *  lists no stray process at all and says so once (`no scan-signatures: no process listed`). */
export function useScanSignatures(text, { warn } = {}) {
  for (const k of Object.keys(SIG)) SIG[k] = [];
  SIG_ABSENT = text === null || text === undefined ? absentNote('scan-signatures.txt', warn) : null;
  let said = false;
  NO_GUARD = () => { if (!said) { said = true; (warn ?? ((m) => process.stderr.write(`${m}\n`)))('no scan-signatures: no process listed'); } };
  for (const l of String(text ?? '').split(/\r?\n/)) {
    const [kind, ...rest] = l.split('\t'); const v = rest.join('\t').trim();
    if (!Object.hasOwn(SIG, kind) || !v) continue;
    if (kind === 'rebuilt') SIG.rebuilt.push(...v.split('|').filter(Boolean));
    else if (kind === 'workspace') SIG.workspace.push(v);
    else { try { SIG[kind].push(new RegExp(kind === 'devbrowser' || kind === 'rebuiltfile' ? v : `^(?:${v})(\\.exe)?$`, 'i')); } catch { /* a bad row is skipped */ } }
  }
}
useScanSignatures(readMachineList('scan-signatures.txt'));
const OWNER_APP = { test: (n) => SIG.ownerapp.some((re) => re.test(n)) };
const DEV_IMAGE = { test: (n) => /^node(\.exe)?$/i.test(n) || SIG.devimage.some((re) => re.test(n)) };
const HEADLESS = /--headless|--remote-debugging-p/i;
const OWN_DAEMON = /tools[\\/](cockpit[\\/]serve|cron[\\/])/i; // left running on purpose: the cockpit, the owner's scheduled jobs
const isDev = (p) => { SIG_ABSENT?.(); return (DEV_IMAGE.test(p.name) || HEADLESS.test(p.cmd) || SIG.devbrowser.some((re) => re.test(p.cmd))) && !OWN_DAEMON.test(p.cmd); };
// One spelling for a path or a command naming one: doubled backslashes, and the Git Bash `/c/x` form.
const slashed = (s) => String(s ?? '').replace(/[\\/]+/g, '/').replace(/(^|[\s"'=;])\/([a-z])\//gi, '$1$2:/').replace(/\/+$/, '').toLowerCase();

/** A real parent is older than its child: Windows reuses PIDs, so a younger "parent" is a stranger. */
const parentOf = (p, table) => { const up = table.get(p.ppid); return up && up.startedMs <= p.startedMs ? up : null; };

function ownerOf(p, table, sessionPids) {
  const seen = new Set();
  for (let cur = p; cur && !seen.has(cur.pid); cur = parentOf(cur, table)) {
    seen.add(cur.pid);
    if (sessionPids.has(cur.pid)) return 'session';
    if (OWNER_APP.test(cur.name)) return 'owner';
  }
  return null;
}

function treeOf(p, table) {
  const stack = [p]; const seen = new Map();
  while (stack.length) {
    const cur = stack.pop();
    if (seen.has(cur.pid)) continue;
    seen.set(cur.pid, cur);
    for (const c of table.values()) if (c.ppid === cur.pid && c.startedMs >= cur.startedMs) stack.push(c);
  }
  return [...seen.values()];
}
const treeMb = (p, table) => treeOf(p, table).reduce((sum, c) => sum + (c.mb ?? 0), 0);

/** The registry's process, only while it really is that session's: a stale file can name a reused PID. */
export function sessionProcess(r, procs) {
  const p = r && procs.get(r.pid);
  return p && /^claude/i.test(p.name) && Math.abs(p.startedMs - at(r.startedAt)) < 60000 ? p : null;
}

/** Old dev tools nobody owns, one item per tree. Always an answer for the owner: the audit showed how a parent chain lies. */
export function findOrphans(table, { now, sessionPids, busyRepos, held = new Set() }) {
  if (!SIG.ownerapp.length) { NO_GUARD?.(); return []; } // no guard for the owner's own processes: offer no kill
  const busy = busyRepos.map(slashed);
  const orphan = (p) => isDev(p) && !held.has(p.pid) && (now - p.startedMs) / 60000 > ORPHAN_MIN && !ownerOf(p, table, sessionPids) && !busy.some((r) => slashed(p.cmd).includes(r))
    && !treeOf(p, table).some((c) => sessionPids.has(c.pid)); // stopping a tree takes everything under it
  const found = [...table.values()].filter(orphan);
  const ids = new Set(found.map((p) => p.pid));
  return found.filter((p) => !ids.has(parentOf(p, table)?.pid))
    .map((p) => ({ pid: p.pid, name: p.name, cmd: p.cmd.slice(0, 120), startedMs: p.startedMs, ageMin: Math.round((now - p.startedMs) / 60000), mb: treeMb(p, table), verdict: 'ask', why: `no live session above it, older than ${ORPHAN_MIN} minutes` }));
}

/** Whether a linked worktree can go. keep: someone is on it. ask: something would be lost. removable: still needs the batch's yes. */
export function proveWorktree({ dirty, ignored, onRemote, locked, inUseBy, openRuns, ageDays }) {
  const keep = [];
  if (inUseBy.length) keep.push(`in use: ${inUseBy.slice(0, 2).join('; ')}`);
  if (openRuns.length) keep.push(`open run: ${openRuns.join(', ')}`);
  if (locked) keep.push('locked');
  if (ageDays < RECENT_DAYS) keep.push('touched in the last day');
  if (keep.length) return { verdict: 'keep', why: keep };
  const ask = [];
  if (dirty) ask.push(`${dirty} changed file(s)`);
  if (!onRemote) ask.push('branch not on the remote');
  if (ignored.length) ask.push(`ignored files that would be lost: ${ignored.slice(0, 4).join(', ')}`);
  if (!ask.length) return { verdict: 'removable', why: ['clean, on the remote, unused'] };
  return { verdict: 'ask', why: ask, risk: dirty || !onRemote ? 'code' : 'leftovers' };
}

// A session or an editor lists every folder of its workspace in its own command line: that is no use of the folder.
const LISTS_FOLDERS = /^(claude|code)(\.exe)?$/i;

/** Who uses a worktree: a live session's folder, a process that names the path, or a scheduled task, which names it even
 *  between runs. tasks: null when they could not be read, which keeps the worktree. */
export function usersOf(w, procs, sessions, tasks = []) {
  const escaped = slashed(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const named = new RegExp(`${escaped}(?![\\w.-])`); // a longer name is another folder
  const inside = (s) => named.test(slashed(s));
  return [
    ...sessions.filter((s) => s.live && inside(s.cwd)).map((s) => `session ${s.name ?? s.id.slice(0, 8)}`),
    ...[...procs.values()].filter((p) => !LISTS_FOLDERS.test(p.name) && inside(p.cmd)).map((p) => `pid ${p.pid} ${p.name}`),
    ...(tasks === null ? ['scheduled tasks could not be read'] : tasks.filter((t) => inside(t.text)).map((t) => `scheduled task ${t.task}`)),
  ];
}

const gitSync = (cwd, ...args) => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], timeout: 120000, maxBuffer: 64 * 1024 * 1024 }).trim();

/** Every link under a worktree, not followed: a junction may point at the main checkout's node_modules. */
function linksUnder(root) {
  const out = []; const stack = [root];
  while (stack.length) {
    const dir = stack.pop();
    let entries; try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      if (e.name === '.git') continue;
      const p = path.join(dir, e.name);
      if (e.isSymbolicLink()) out.push({ path: p, target: fs.readlinkSync(p) });
      else if (e.isDirectory()) stack.push(p);
    }
  }
  return out;
}

/** Puts links back as they were. A folder a partial removal took stays gone: git's own error is what the caller must see. */
function restoreLinks(links) {
  for (const l of links) {
    try { fs.symlinkSync(l.target, l.path, fs.statSync(path.resolve(path.dirname(l.path), l.target)).isDirectory() ? 'junction' : 'file'); } catch { /* see above */ }
  }
}

/** Removes a clean worktree: never --force. Its untracked links go first and come back if git refuses, so a shared folder is
 *  never walked. A tracked link stays: dropping it would dirty the tree, and git removes it as a link. */
export function removeWorktree({ main, path: w }) {
  if (gitSync(w, 'status', '--porcelain').split(/\r?\n/).filter(Boolean).length) throw new Error(`${w}: has changes now, kept`);
  const tracked = new Set(gitSync(w, 'ls-files', '-s').split(/\r?\n/).filter((l) => l.startsWith('120000')).map((l) => path.resolve(w, l.split('\t')[1])));
  const dropped = [];
  try {
    for (const l of linksUnder(w).filter((x) => !tracked.has(path.resolve(x.path)))) { fs.unlinkSync(l.path); dropped.push(l); }
    gitSync(main, 'worktree', 'remove', w);
  } catch (e) {
    restoreLinks(dropped);
    throw e;
  }
}

/** Stops a process tree by PID, only if the PID is still the same process (R-OPS-01: never by name). Windows: taskkill
 *  /T takes the tree. Linux and macOS: SIGTERM to each PID of the tree the table shows (children no older than their
 *  parent), the top first, so a supervisor above does not restart what goes below it. */
export function stopProcess(item, table, { kill = (c, a) => execFileSync(c, a, { windowsHide: true, stdio: 'ignore', timeout: 30000 }), signal = (pid, sig) => process.kill(pid, sig), platform = process.platform } = {}) {
  const now = table.get(item.pid);
  if (!now) return 'already gone';
  if (now.startedMs !== item.startedMs) throw new Error(`PID ${item.pid} is no longer the same process`);
  if (platform === 'win32') kill('taskkill', ['/PID', String(item.pid), '/T', '/F']);
  else for (const p of treeOf(now, table)) { try { signal(p.pid, 'SIGTERM'); } catch (e) { if (e.code !== 'ESRCH') throw e; } } // gone already: fine
  return 'stopped';
}

// --- machine facts, per OS: the process table and the owner's scheduled tasks --------------------------------------------

const PS_TABLE = "[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-CimInstance Win32_Process | ForEach-Object { [pscustomobject]@{ pid=$_.ProcessId; ppid=$_.ParentProcessId; name=$_.Name; cmd=$_.CommandLine; ws=$_.WorkingSetSize; s=$(if($_.CreationDate){[DateTimeOffset]::new($_.CreationDate).ToUnixTimeMilliseconds()}else{0}) } } | ConvertTo-Json -Compress";

// `ps` flags that GNU (Linux) and BSD (macOS) ps both read, in the C locale so lstart is in English.
const PS_ROWS = ['-A', '-o', 'pid=,ppid=,rss=,lstart=,command='];
const PS_NAMES = ['-A', '-o', 'pid=,comm='];
const MONTH = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };

/** A process's name, as Windows' image name reads. Linux: the last part of argv[0], since `comm` is the main thread's
 *  name (Node 26 calls it node-MainThread) or a versioned binary's file name; a kernel thread keeps its [name]. macOS:
 *  the last part of `comm`, which is the executable's path and may hold spaces, asked apart and joined by PID. */
const nameOf = (platform, cmd, comm) => (platform === 'darwin' ? path.posix.basename(comm ?? '')
  : /^\[.*\]$/.test(cmd) ? cmd : path.posix.basename(/^\S*/.exec(cmd)[0]));

/** The process table from `ps` (Linux, macOS): rss is in KiB, lstart (`Sun Dec 20 10:31:05 2026`) in local time, to the
 *  second on both sides of a scan and its act. names: the `pid=,comm=` rows, read on macOS only. */
export function parsePs(rows, names = '', { platform = process.platform } = {}) {
  const comm = new Map();
  for (const l of String(names).split('\n')) { const m = /^\s*(\d+)\s(.*)$/.exec(l); if (m) comm.set(Number(m[1]), m[2].trim()); }
  const out = new Map();
  for (const l of String(rows).split('\n')) {
    const m = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+\w{3}\s+(\w{3})\s+(\d{1,2})\s+(\d\d):(\d\d):(\d\d)\s+(\d{4})(?:\s(.*))?$/.exec(l);
    if (!m || MONTH[m[4]] === undefined) continue;
    const pid = Number(m[1]), cmd = (m[10] ?? '').trim();
    out.set(pid, { pid, ppid: Number(m[2]), name: nameOf(platform, cmd, comm.get(pid)), cmd, startedMs: new Date(+m[9], MONTH[m[4]], +m[5], +m[6], +m[7], +m[8]).getTime(), mb: Math.round(Number(m[3]) / 1024) });
  }
  return out;
}

export function processTable({ platform = process.platform, exec = execFileSync } = {}) {
  if (platform === 'win32') {
    const out = exec('powershell', ['-NoProfile', '-NonInteractive', '-Command', PS_TABLE], { encoding: 'utf8', windowsHide: true, maxBuffer: 256 * 1024 * 1024, timeout: 60000, stdio: ['ignore', 'pipe', 'ignore'] });
    return new Map(JSON.parse(out).map((r) => [r.pid, { pid: r.pid, ppid: r.ppid, name: r.name ?? '', cmd: r.cmd ?? '', startedMs: r.s, mb: Math.round((r.ws ?? 0) / 1048576) }]));
  }
  const ps = (args) => exec('ps', args, { encoding: 'utf8', windowsHide: true, maxBuffer: 256 * 1024 * 1024, timeout: 60000, stdio: ['ignore', 'pipe', 'ignore'], env: { ...process.env, LC_ALL: 'C' } });
  return parsePs(ps(PS_ROWS), platform === 'darwin' ? ps(PS_NAMES) : '', { platform });
}

const PS_TASKS = "[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-ScheduledTask | Where-Object { $_.TaskPath -notlike '\\Microsoft*' } | ForEach-Object { $n=$_.TaskName; $_.Actions | ForEach-Object { [pscustomobject]@{ task=$n; text=\"$($_.Execute) $($_.Arguments) $($_.WorkingDirectory)\" } } } | ConvertTo-Json -Compress";

/** Where the owner's own scheduled units live: systemd user units on Linux (tools/cron's timers among them), launchd
 *  agents on macOS. Their files name what runs and where. */
const unitDirOf = (platform, { home = os.homedir(), env = process.env } = {}) => (platform === 'darwin'
  ? path.join(home, 'Library', 'LaunchAgents')
  : path.join(env.XDG_CONFIG_HOME || path.join(home, '.config'), 'systemd', 'user'));

/** The owner's scheduled tasks, each with what it runs and where; null when they cannot be read. Linux and macOS: every
 *  unit file of the owner's (service, timer or agent) and every line of their crontab. */
export function scheduledTasks({ platform = process.platform, exec = execFileSync, dir = unitDirOf(platform), read = (f) => fs.readFileSync(f, 'utf8'), list = (d) => fs.readdirSync(d) } = {}) {
  try {
    if (platform === 'win32') {
      const out = exec('powershell', ['-NoProfile', '-NonInteractive', '-Command', PS_TASKS], { encoding: 'utf8', windowsHide: true, maxBuffer: 16 * 1024 * 1024, timeout: 60000, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
      return out ? [JSON.parse(out)].flat() : [];
    }
    let files = [];
    try { files = list(dir).filter((f) => /\.(service|timer|plist)$/.test(f)); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    const tasks = files.map((f) => ({ task: f, text: read(path.join(dir, f)) }));
    let tab = '';
    try { tab = exec('crontab', ['-l'], { encoding: 'utf8', windowsHide: true, timeout: 30000, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { if (e.code !== 'ENOENT' && e.status !== 1) throw e; } // no crontab, or none for this user
    for (const l of String(tab).split('\n').map((x) => x.trim()).filter((x) => x && !x.startsWith('#'))) tasks.push({ task: `crontab: ${l.slice(0, 60)}`, text: l });
    return tasks;
  } catch { return null; }
}

function registry() {
  const dir = path.join(os.homedir(), '.claude', 'sessions');
  const out = [];
  for (const f of fs.readdirSync(dir).filter((x) => /^\d+\.json$/.test(x))) {
    try { out.push(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))); } catch { out.partial = true; } // being written: its session may be live
  }
  return out;
}

const REBUILT = new Set(['dist', 'build', 'out', 'target', 'coverage', 'test-results', '.cache']);
const isRebuilt = (p) => /\.log$/.test(p) || SIG.rebuiltfile.some((re) => re.test(p)) || p.split('/').filter(Boolean).some((s) => REBUILT.has(s) || SIG.rebuilt.includes(s));
const run = promisify(execFile);
const git = async (cwd, ...args) => { try { return (await run('git', ['-C', cwd, ...args], { windowsHide: true, timeout: 120000, maxBuffer: 64 * 1024 * 1024 })).stdout.trim(); } catch { return null; } };

export async function worktreeFacts(w, procs, sessions, tasks = []) {
  const status = (await git(w, 'status', '--porcelain', '--ignored')) ?? '?? unreadable';
  const lines = status.split(/\r?\n/).filter(Boolean);
  const ignored = lines.filter((l) => l.startsWith('!! ')).map((l) => l.slice(3).replace(/^"|"$/g, '')).filter((p) => !isRebuilt(p));
  const upstream = await git(w, 'rev-parse', '--abbrev-ref', '@{u}');
  const onRemote = upstream ? (await git(w, 'rev-list', '--count', '@{u}..HEAD')) === '0' : Boolean(await git(w, 'branch', '-r', '--contains', 'HEAD'));
  const stamps = [Date.parse((await git(w, 'log', '-1', '--format=%cI')) ?? '') || 0];
  const headLog = await git(w, 'rev-parse', '--git-path', 'logs/HEAD');
  if (headLog) { try { stamps.push(fs.statSync(path.resolve(w, headLog)).mtimeMs); } catch { /* no reflog */ } }
  return { dirty: lines.filter((l) => !l.startsWith('!! ')).length, ignored, onRemote, inUseBy: usersOf(w, procs, sessions, tasks), ageDays: (Date.now() - Math.max(...stamps)) / 86400000 };
}

async function pool(items, limit, work) {
  const out = []; let next = 0;
  await Promise.all(Array.from({ length: limit }, async () => { while (next < items.length) { const i = next++; out[i] = await work(items[i]); } }));
  return out;
}

function rootsOf(vault) {
  try { return parse(fs.readFileSync(path.join(vault, 'local', 'roots.yaml'), 'utf8')).roots ?? []; } catch { return []; }
}

async function scanWorktrees({ roots, runs, sessions, procs, tasks, alerts, closed }) {
  const list = [];
  for (const root of roots) {
    const mains = childRepos(root).filter((r) => r.main).map((r) => r.dir);
    const workspaces = fs.readdirSync(root).filter((f) => SIG.workspace.some((ext) => f.endsWith(ext))).map((f) => path.join(root, f));
    for (const main of mains) {
      for (const block of ((await git(main, 'worktree', 'list', '--porcelain')) ?? '').split(/\r?\n\r?\n/).filter(Boolean).slice(1)) {
        const w = /^worktree (.+)$/m.exec(block)?.[1]?.trim();
        if (w && fs.existsSync(w)) list.push({ w, main, locked: /^locked/m.test(block), workspaces });
      }
    }
  }
  const alerted = new Set(alerts.filter((a) => a.id === 'ALR-WORKTREE').map((a) => slashed(a.title.replace(/^.*?: /, ''))));
  return pool(list, 8, async ({ w, main, locked, workspaces }) => {
    const facts = await worktreeFacts(w, procs, sessions, tasks);
    const named = runs.filter((r) => (r.repos ?? []).some((q) => slashed(q.worktree) === slashed(w)));
    const openRuns = named.filter((r) => !closed.has(r.status)).map((r) => r.id);
    for (const r of named) { const t = at(r.updated); if (Number.isFinite(t)) facts.ageDays = Math.min(facts.ageDays, (Date.now() - t) / 86400000); } // a run closed today may still be looked at
    const proof = proveWorktree({ ...facts, locked, openRuns });
    const workspace = workspaces.filter((f) => { try { return slashed(fs.readFileSync(f, 'utf8')).includes(path.basename(w).toLowerCase()); } catch { return false; } });
    return { route: 'worktrees', path: w.replaceAll('\\', '/'), main, alerted: alerted.has(slashed(w)), ...facts, ageDays: Math.round(facts.ageDays), verdict: proof.verdict, why: proof.why, risk: proof.risk, workspace };
  });
}

function ledgerProcesses(run) {
  const open = new Map();
  let text = ''; try { text = fs.readFileSync(path.join(run.dir, 'ledger.jsonl'), 'utf8'); } catch { return []; }
  for (const line of text.split(/\r?\n/).filter(Boolean)) {
    let o; try { o = JSON.parse(line); } catch { continue; }
    if (o.kind !== 'process') continue;
    const key = o.pid ?? o.task_id;
    if (o.event === 'started') open.set(key, o); else if (o.event === 'stopped' || o.event === 'kept') open.delete(key); // kept: plan 050
  }
  return [...open.values()];
}

function memoryLine(procs) {
  const by = new Map();
  for (const p of procs.values()) by.set(p.name, (by.get(p.name) ?? 0) + p.mb);
  const top = [...by].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n, mb]) => `${n.replace(/\.exe$/i, '')} ${(mb / 1024).toFixed(1)} GB`).join(', ');
  return `RAM ${(os.freemem() / 2 ** 30).toFixed(1)} of ${(os.totalmem() / 2 ** 30).toFixed(1)} GB free; most: ${top}`;
}

// --- commands --------------------------------------------------------------------------------------------------------------

export async function scan({ vault, now = Date.now() }) {
  const { buildSnapshot, createCache } = await import('../cockpit/model.mjs');
  const { CLOSED } = await import('../cockpit/shared/vocab.mjs');
  const snap = await buildSnapshot({ vault, cache: createCache?.() });
  const procs = processTable();
  const allReg = registry();
  const reg = allReg.filter((r) => procs.has(r.pid));
  const sessionPids = new Set(reg.map((r) => r.pid));
  const liveIds = new Set(reg.map((r) => r.sessionId));
  const byId = new Map(snap.sessions.map((s) => [s.id, s]));
  const names = new Map((snap.projects ?? []).map((p) => [p.id, p.name ?? p.id]));
  const whereOf = (project, subject) => `${names.get(project) ?? project}/${subject ?? '-'}`; // the owner reads repository names, never ids
  const busyRepos = snap.sessions.filter((s) => s.live && (s.status === 'busy' || (s.background ?? []).length)).map((s) => s.cwd).filter(Boolean);
  const items = [];
  const add = (prefix, o) => items.push({ id: `${prefix}${items.filter((i) => i.id.startsWith(prefix)).length + 1}`, ...o });

  for (const r of snap.runs.filter((x) => snap.alerts.some((a) => a.id === 'ALR-PROCESS' && a.run === x.id))) {
    // ALR-PROCESS also fires on a closed run (`partial` is closed) whose session is still at work: any live session on the run holds it.
    const onRun = snap.sessions.some((s) => s.live && ((s.project === r.project && s.subject === r.subject) || (s.runs ?? []).some((l) => l?.run === r.id)));
    for (const e of ledgerProcesses(r)) {
      const proc = e.pid != null ? procs.get(e.pid) ?? null : null;
      const sessionLive = onRun || liveIds.has(e.session) ? true : e.session && !allReg.partial ? false : null;
      add('p', { route: 'processes', run: r.id, where: whereOf(r.project, r.subject), dir: r.dir, session: e.session ?? null, pid: e.pid ?? null, task_id: e.task_id ?? null, command: e.command, ts: e.ts, startedMs: proc?.startedMs ?? null, ...proveRegistered(e, proc, { sessionLive }) });
    }
  }
  const held = new Set(items.filter((i) => i.pid != null).map((i) => i.pid)); // a run already speaks for these, whatever its verdict
  for (const o of findOrphans(procs, { now, sessionPids, busyRepos, held })) add('o', { route: 'processes', ...o });
  for (const w of await scanWorktrees({ roots: rootsOf(vault), runs: snap.runs, sessions: snap.sessions, procs, tasks: scheduledTasks(), alerts: snap.alerts, closed: CLOSED })) add('w', w);

  const seenIdle = new Set();
  const idle = (s) => {
    if (seenIdle.has(s.id)) return;
    seenIdle.add(s.id);
    const idleMin = idleMinutes(s.status_since, now);
    const entry = reg.find((r) => r.sessionId === s.id);
    const proc = sessionProcess(entry, procs);
    if (idleMin < IDLE_MIN || !proc) return;
    add('s', { route: 'idle-sessions', session: s.id, name: s.name, where: whereOf(s.project, s.subject), pid: proc.pid, startedMs: proc.startedMs, statusAt: entry.statusUpdatedAt, idleMin, mb: treeMb(proc, procs), context: Math.round((s.peak_context ?? 0) / 1000), verdict: 'ask', why: 'finished its turn and waits for nobody' });
  };
  for (const s of snap.sessions) if (s.live && isParked(s)) idle(s);

  for (const a of snap.alerts) {
    let route = routeOf(a, byId.get(a.session));
    if (route === 'idle-sessions' && !items.some((i) => i.route === route && i.session === a.session)) route = 'report'; // idle for less than an hour
    if (route === 'worktrees' || route === 'processes' || route === 'idle-sessions' || route === 'skip') continue;
    const r = snap.runs.find((x) => x.id === a.run);
    const base = { route, alert: a.id, title: a.title, where: whereOf(a.project, a.subject), since: a.since, session: a.session, run: a.run };
    if (route === 'stale-runs') add('r', { ...base, status: r?.status, next: r?.next, updated: r?.updated, dir: r?.dir, worktrees: (r?.repos ?? []).map((q) => q.worktree).filter(Boolean), verdict: 'ask', why: 'nobody works on it' });
    else if (route === 'investigate') add('i', { ...base, verdict: 'look' });
    else add('n', { ...base, verdict: 'report' });
  }
  return { generated: new Date(now).toISOString(), vault, memory: memoryLine(procs), alerts: snap.alerts.length, items };
}

/** The summary is all the skill reads: a run with nothing to do ends here. */
export function summary(map) {
  const of = (route) => map.items.filter((i) => i.route === route);
  const lines = [`${map.alerts} open alerts. ${map.memory}.`];
  const row = (i, text) => lines.push(`  ${i.id} ${i.verdict} ${text}`);
  const proc = of('processes');
  if (proc.length) { lines.push(`processes (${proc.length}):`); for (const i of proc) row(i, `${i.pid ?? i.task_id} ${i.name ?? ''} ${i.mb != null ? `${i.mb} MB ` : ''}${i.where ?? ''}: ${i.why}${i.cmd ? ` :: ${i.cmd}` : ''}`); }
  const wt = of('worktrees');
  if (wt.length) {
    const n = (v) => wt.filter((i) => i.verdict === v).length;
    lines.push(`worktrees (${wt.length}): ${n('removable')} removable, ${n('ask')} to answer, ${n('keep')} kept`);
    for (const i of wt.filter((x) => x.alerted)) row(i, `${i.path} [alerted]: ${i.why.join('; ')}`);
    const repos = new Map();
    for (const i of wt.filter((x) => x.verdict !== 'keep' && !x.alerted)) { const k = `${path.basename(i.main)} ${i.risk ?? i.verdict}`; repos.set(k, [...(repos.get(k) ?? []), i.id]); }
    for (const [k, ids] of repos) lines.push(`  ${k} (${ids.length}): ${ids.join(',')}`);
    const left = new Map();
    for (const i of wt.filter((x) => x.risk === 'leftovers')) for (const g of i.ignored) { const k = g.split('/').filter(Boolean).slice(0, 2).join('/'); left.set(k, (left.get(k) ?? 0) + 1); }
    if (left.size) lines.push(`  leftovers lost on removal: ${[...left].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} (${n})`).join(', ')}`); // all of them: the rare ones may be the only copy
  }
  for (const route of ['stale-runs', 'idle-sessions', 'investigate']) {
    const list = of(route);
    if (!list.length) continue;
    lines.push(`${route} (${list.length}):`);
    for (const i of list) row(i, route === 'idle-sessions' ? `${i.name} ${i.where} idle ${Math.round(i.idleMin / 60)} h, ${i.mb} MB, context ${i.context}k` : `${i.alert} ${i.where}: ${i.title}`);
  }
  const rep = of('report');
  if (rep.length) { lines.push(`for you (${rep.length}):`); for (const i of rep) row(i, `${i.alert} ${i.where}: ${i.title}`); }
  if (lines.length === 1) lines.push('Nothing to do.');
  return lines.join('\n');
}

const NO_YES_NEEDED = new Set(['stop', 'mark-stopped']);

export async function act(map, ids, { yes = false, dryRun = false, platform = process.platform, procs = processTable({ platform }), reg = registry(), kill, signal, now = Date.now() } = {}) {
  if (!(now - at(map.generated) <= MAP_MAX_MIN * 60000)) return [`the map is over ${MAP_MAX_MIN} minutes old or has no date: scan again and ask the owner again, because item ids change between scans and an old answer applies to nothing`];
  const out = [];
  const stop = (i) => stopProcess(i, procs, { platform, ...(kill ? { kill } : {}), ...(signal ? { signal } : {}) });
  for (const id of ids) {
    const i = map.items.find((x) => x.id === id);
    const done = (result) => out.push(`${id} ${result}`);
    if (!i) { done('unknown item'); continue; }
    if (!['processes', 'worktrees', 'idle-sessions'].includes(i.route)) { done(`no act for ${i.route}: its process says what to do`); continue; }
    if (i.verdict === 'keep') { done(`kept: ${[i.why].flat().join('; ')}`); continue; }
    // No answer reaches these: the proof called the process a stranger, or removal would take someone's code.
    if (i.run && i.route === 'processes' && i.verdict === 'ask') { done(`not stopped, whatever the answer: ${i.why}`); continue; }
    if (i.risk === 'code') { done(`not removed, whatever the answer: ${[i.why].flat().join('; ')}; settle it in that project's own session`); continue; }
    if (!NO_YES_NEEDED.has(i.verdict) && !yes) { done('needs the owner\'s yes (--yes)'); continue; }
    if (i.run && i.route === 'processes') {
      if (reg.partial) { done('kept: a session file could not be read, try again'); continue; }
      if (i.session && reg.some((r) => r.sessionId === i.session && procs.has(r.pid))) { done('kept: its session is live again'); continue; }
    }
    try {
      if (i.route === 'worktrees') {
        const facts = await worktreeFacts(i.path, procs, reg.map((r) => ({ live: true, cwd: r.cwd, id: r.sessionId, name: r.name })), scheduledTasks({ platform }));
        const again = proveWorktree({ ...facts, locked: false, openRuns: [] });
        if (again.verdict === 'keep') { done(`kept now: ${again.why.join('; ')}`); continue; }
        if (reg.partial) { done('kept: a session file could not be read, try again'); continue; }
        if (again.why.join() !== [i.why].flat().join() || facts.ignored.join() !== (i.ignored ?? []).join()) { done(`changed since the scan, kept: ${again.why.join('; ')}`); continue; } // a yes covers what the owner was shown
        if (!dryRun) removeWorktree({ main: i.main, path: i.path });
        done(`${dryRun ? 'would remove' : 'removed'} ${i.path}${i.workspace?.length ? `; update ${i.workspace.join(', ')}` : ''}`);
      } else if (i.route === 'idle-sessions') {
        const r = reg.find((x) => x.sessionId === i.session && x.pid === i.pid);
        if (!r || r.status !== 'idle' || r.statusUpdatedAt !== i.statusAt || !sessionProcess(r, procs)) { done('kept: no longer the idle session the owner answered about'); continue; }
        done(dryRun ? `would stop ${i.pid}` : stop(i));
      } else if (i.verdict === 'mark-stopped') {
        const { appendMany } = await import('../run-state/ledger.mjs');
        if (!dryRun) appendMany(i.dir, [{ kind: 'process', entry: { command: i.command, event: 'stopped', ...(i.pid != null ? { pid: i.pid } : { task_id: i.task_id }) } }]);
        done(`${dryRun ? 'would record' : 'recorded'} stopped in ${i.run}`);
      } else {
        const result = dryRun ? `would stop ${i.pid}` : stop(i);
        if (!dryRun && i.dir) { const { appendMany } = await import('../run-state/ledger.mjs'); appendMany(i.dir, [{ kind: 'process', entry: { command: i.command, event: 'stopped', pid: i.pid } }]); }
        done(result);
      }
    } catch (e) { done(`failed: ${String(e.message).split('\n')[0]}`); }
  }
  return out;
}

async function main(argv) {
  const [cmd, ...rest] = argv;
  const opt = (name) => { const i = rest.indexOf(name); return i >= 0 ? rest[i + 1] : undefined; };
  if (cmd === 'scan') {
    const { vault } = locateVault({ core: CORE });
    if (!vault) { console.error('no Vault found'); return 2; }
    const map = await scan({ vault });
    if (opt('--out')) fs.writeFileSync(opt('--out'), JSON.stringify(map, null, 1));
    console.log(summary(map));
    return 0;
  }
  if (cmd === 'act' && opt('--map') && opt('--items')) {
    const map = JSON.parse(fs.readFileSync(opt('--map'), 'utf8'));
    for (const line of await act(map, opt('--items').split(','), { yes: rest.includes('--yes'), dryRun: rest.includes('--dry-run') })) console.log(line);
    return 0;
  }
  console.error('usage: scan.mjs scan [--out <map.json>] | act --map <map.json> --items a,b [--yes] [--dry-run]');
  return 2;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = await main(process.argv.slice(2));

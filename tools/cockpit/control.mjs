// Continuing an ended session from the cockpit (plan 017 slice 3, D5). The server runs `claude -r <id> -p` hidden in
// the session's folder, the owner's text on stdin (never on a command line), reads its stream-json output and keeps
// the job in memory. Only an ended session: a live one is answered in VS Code (shared/reply.mjs). The cockpit stops
// its own jobs by PID tree, on request and when it stops (R-OPS-01); every process runs hidden (R-OPS-03).
import { spawn as nodeSpawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { REPLY, safeId } from './shared/reply.mjs';

const KEEP = 20; // finished jobs kept for the page
const TAIL = 2000; // characters of stderr kept for a failure

/** The claude executable without a shell: CLAUDE_BIN, the newest one the VS Code extension bundles (plan 038: the CLI on
 *  PATH can be far older), a claude(.exe) on PATH, or the native exe behind the npm .cmd shim (Node refuses to run a .cmd
 *  without a shell, and a shell would parse the arguments). Null when none is found. */
export function findClaude({ env = process.env, exists = fs.existsSync, platform = process.platform, readdir = fs.readdirSync } = {}) {
  if (env.CLAUDE_BIN) return env.CLAUDE_BIN;
  const p = platform === 'win32' ? path.win32 : path.posix;
  const home = env.USERPROFILE ?? env.HOME;
  if (home) {
    const ext = p.join(home, '.vscode', 'extensions');
    let names = [];
    try { names = readdir(ext); } catch { /* no VS Code here */ }
    const version = (n) => /^anthropic\.claude-code-(\d+)\.(\d+)\.(\d+)/.exec(n)?.slice(1).map(Number) ?? null;
    const newest = names.filter(version).sort((a, b) => { const x = version(a), y = version(b); return y[0] - x[0] || y[1] - x[1] || y[2] - x[2]; });
    for (const n of newest) {
      const exe = p.join(ext, n, 'resources', 'native-binary', platform === 'win32' ? 'claude.exe' : 'claude');
      if (exists(exe)) return exe;
    }
  }
  for (const dir of String(env.PATH ?? env.Path ?? '').split(platform === 'win32' ? ';' : ':').filter(Boolean)) {
    if (platform !== 'win32') { if (exists(p.join(dir, 'claude'))) return p.join(dir, 'claude'); continue; }
    if (exists(p.join(dir, 'claude.exe'))) return p.join(dir, 'claude.exe');
    const native = p.join(dir, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe');
    if (exists(p.join(dir, 'claude.cmd')) && exists(native)) return native;
  }
  return null;
}

/** Stop a job's process and its children; true when it is gone (taskkill 128: no such process, already gone). */
export const killTree = (pid) => {
  if (process.platform === 'win32') return [0, 128].includes(spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }).status);
  try { process.kill(pid, 'SIGTERM'); return true; } catch (e) { return e.code === 'ESRCH'; }
};

/** The environment of a resumed session: the server's, minus the markers of a Claude session that started the server. */
export function childEnv(env) {
  const out = { ...env };
  for (const k of ['CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'CLAUDE_CODE_SSE_PORT']) delete out[k];
  return out;
}

export function createControl({ spawn = nodeSpawn, bin = undefined, exists = fs.existsSync, kill = killTree, env = process.env, now = () => Date.now() } = {}) {
  const jobs = new Map();
  const procs = new Map();
  const view = (j) => (j ? { ...j } : null);
  const prune = () => {
    const done = [...jobs.values()].filter((j) => j.state !== 'running');
    for (const j of done.slice(0, Math.max(0, done.length - KEEP))) jobs.delete(j.id);
  };
  const runningOn = (session) => [...jobs.values()].some((j) => j.session === session && j.state === 'running');

  function start(s, text) {
    const t = String(text ?? '').trim();
    if (!s || !safeId(s.id)) throw new Error('no such session');
    // A job's own `claude -p` may make the session read live: name the job first.
    if (runningOn(s.id)) throw new Error('the cockpit is already continuing this session');
    if (s.live) throw new Error('this session is open in VS Code: answer it there (the cockpit only resumes an ended session)');
    if (!t) throw new Error('the answer is empty');
    if (t.length > REPLY.maxChars) throw new Error(`the answer is longer than ${REPLY.maxChars} characters`);
    if (!s.cwd || !exists(s.cwd)) throw new Error('its folder is not on disk');
    const exe = bin === undefined ? findClaude({ env, exists }) : bin;
    if (!exe) throw new Error('claude was not found (set CLAUDE_BIN)');
    const job = { id: crypto.randomBytes(6).toString('hex'), session: s.id, asked: t, started: new Date(now()).toISOString(), ended: null, state: 'running', text: '', tools: 0, last_tool: null, turns: null, cost_usd: null, denials: 0, exit: null, error: null, pid: null };
    const p = spawn(exe, ['-r', s.id, '-p', '--output-format', 'stream-json', '--verbose'], { cwd: s.cwd, windowsHide: true, env: childEnv(env), stdio: ['pipe', 'pipe', 'pipe'] });
    job.pid = p.pid ?? null;
    jobs.set(job.id, job);
    procs.set(job.id, p);
    let buf = '', err = '', result = false;
    const onLine = (l) => {
      let e;
      try { e = JSON.parse(l); } catch { return; }
      if (e?.type === 'assistant') {
        for (const c of e.message?.content ?? []) {
          if (c?.type === 'text' && c.text) job.text = c.text;
          if (c?.type === 'tool_use') { job.tools += 1; job.last_tool = c.name ?? null; }
        }
      } else if (e?.type === 'result') {
        result = true;
        if (typeof e.result === 'string' && e.result) job.text = e.result;
        job.turns = e.num_turns ?? null; job.cost_usd = e.total_cost_usd ?? null; job.denials = (e.permission_denials ?? []).length;
        if (e.is_error) job.error = e.result || e.subtype || 'the session ended with an error';
      }
    };
    p.stdout?.setEncoding?.('utf8');
    p.stdout?.on('data', (c) => { buf += c; let i; while ((i = buf.indexOf('\n')) >= 0) { onLine(buf.slice(0, i)); buf = buf.slice(i + 1); } });
    p.stderr?.on('data', (c) => { err = (err + c).slice(-TAIL); });
    const finish = (code) => {
      if (buf.trim()) { onLine(buf); buf = ''; }
      procs.delete(job.id);
      if (job.state !== 'running') return;
      job.exit = code; job.ended = new Date(now()).toISOString();
      job.state = !job.error && (code === 0 || result) ? 'done' : 'failed';
      if (job.state === 'failed' && !job.error) job.error = err.trim() || `claude exited with ${code}`;
      prune();
    };
    p.on('close', finish);
    p.on('error', (e) => { job.error = e.message; finish(null); });
    p.stdin?.on?.('error', () => {});
    p.stdin?.end(t);
    return view(job);
  }

  function stop(id) {
    const j = jobs.get(id);
    if (!j || j.state !== 'running') return false;
    // A kill that failed leaves the job running with the reason, so its process is never forgotten while alive.
    if (j.pid && kill(j.pid) === false) { j.error = `could not stop process ${j.pid}`; return false; }
    j.state = 'stopped'; j.ended = new Date(now()).toISOString(); j.error = null;
    procs.delete(id);
    return true;
  }

  return {
    start, stop,
    get: (id) => view(jobs.get(id)),
    list: () => [...jobs.values()].map(view),
    running: (session) => runningOn(session),
    stopAll: () => { for (const j of [...jobs.values()]) if (j.state === 'running') stop(j.id); },
  };
}

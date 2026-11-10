// The cockpit drives a Claude session (plan 038 slice 1). A driven session is one `claude -p` process with streaming input
// (`--input-format stream-json`), started hidden in its folder: the owner's messages go to its stdin one JSON line each,
// for as long as stdin stays open, and every turn ends with a `result` event. One writer at a time (the baton): the
// cockpit's process, or the VS Code tab after a take over, never both. Jobs live in memory; the cockpit stops its own
// processes by PID tree, on request and when it stops (R-OPS-01); every process runs hidden (R-OPS-03).
import { spawn as nodeSpawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { contextOf } from '../hooks/account-guard.mjs';
import { childEnv, findClaude, killTree } from './control.mjs';
import { REPLY, safeId } from './shared/reply.mjs';
import { MODES } from './takeback.mjs';

const STEPS = 12; // the last steps a card shows
const STEP_CHARS = 300;
const TEXT_CHARS = 1500;
const TAIL = 2000; // characters of stderr kept for a failure
const WAIT_MS = 10000; // a take over waits this long for the process to end, then stops it
const GRACE_MS = 2 * 60 * 1000; // a hand back right after a take over waits this long for the VS Code tab to show
const STREAM = ['--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose'];
const RUNNING = new Set(['working', 'idle', 'handing']);

const cut = (t, n) => { const s = String(t ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };

/** R-ACCT-01: the reason a folder may not be driven from here, or null. Only a folder whose context names a Claude login
 *  other than the one the cockpit runs under is refused; the reason never carries an address. */
export function accountProblem(cwd, { map = readMap(), account = claudeAccount(), context = (dir, m) => contextOf(dir, m) } = {}) {
  if (!map) return null;
  const name = context(cwd, map);
  const want = name ? map.contexts?.[name]?.claudeAccount : null;
  if (!want) return null;
  if (!account) return `R-ACCT-01: this folder is in the "${name}" context and the cockpit cannot tell which Claude login it runs under`;
  if (String(want).toLowerCase() === String(account).toLowerCase()) return null;
  return `R-ACCT-01: this folder is in the "${name}" context, whose Claude login is not the one the cockpit runs under: open it in VS Code under its own profile`;
}
function readMap() {
  const file = process.env.EOS_ACCOUNT_MAP || path.join(os.homedir(), '.claude', 'account-map.json');
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}
function claudeAccount() {
  const dir = process.env.CLAUDE_CONFIG_DIR;
  const file = dir ? path.join(dir, '.claude.json') : path.join(os.homedir(), '.claude.json');
  try { return JSON.parse(fs.readFileSync(file, 'utf8')).oauthAccount?.emailAddress ?? null; } catch { return null; }
}

const userLine = (text) => `${JSON.stringify({ type: 'user', message: { role: 'user', content: [{ type: 'text', text }] } })}\n`;

export function createDrive({ spawn = nodeSpawn, bin = undefined, exists = fs.existsSync, kill = killTree, env = process.env, now = () => Date.now(),
  uuid = () => crypto.randomUUID(), account = (cwd) => accountProblem(cwd), waitMs = WAIT_MS } = {}) {
  const jobs = new Map(); // session id → its job
  const procs = new Map(); // session id → its process, while it runs
  let requests = 0;
  const iso = () => new Date(now()).toISOString();
  const view = (j) => { if (!j) return null; const { onEnd, interrupting, ...out } = j; return { ...out, steps: j.steps.map((s) => ({ ...s })) }; };
  const step = (j, kind, text) => { j.steps.push({ at: iso(), kind, text: cut(text, STEP_CHARS) }); if (j.steps.length > STEPS) j.steps.splice(0, j.steps.length - STEPS); };

  function textOf(text) {
    const t = String(text ?? '').trim();
    if (!t) throw new Error('the message is empty');
    if (t.length > REPLY.maxChars) throw new Error(`the message is longer than ${REPLY.maxChars} characters`);
    return t;
  }
  function claude(cwd) {
    if (!cwd || !exists(cwd)) throw new Error('its folder is not on disk');
    const no = account(cwd);
    if (no) throw new Error(no);
    const exe = bin === undefined ? findClaude({ env, exists }) : bin;
    if (!exe) throw new Error('claude was not found (set CLAUDE_BIN)');
    return exe;
  }

  function run(job, exe, args, first) {
    const p = spawn(exe, args, { cwd: job.cwd, windowsHide: true, env: childEnv(env), stdio: ['pipe', 'pipe', 'pipe'] });
    Object.assign(job, { pid: p.pid ?? null, state: 'working', ended: null, exit: null, error: null, queued: 0, interrupting: false });
    procs.set(job.id, p);
    const base = job.cost_usd ?? 0; // a resumed process counts its cost from zero
    let buf = '', err = '';
    const onLine = (l) => {
      let e;
      try { e = JSON.parse(l); } catch { return; }
      // A turn starts with the CLI's own init (confirmed on 2.1.322, also for a queued message) and ends with its result:
      // the state follows those events, never a count of what the CLI may fold or drop (review 1 #2).
      if (e?.type === 'system' && e.subtype === 'init') { if (job.state === 'idle') job.state = 'working'; return; }
      if (e?.type === 'assistant') {
        if (job.state === 'idle') job.state = 'working';
        for (const c of e.message?.content ?? []) {
          if (c?.type === 'text' && c.text) { job.text = cut(c.text, TEXT_CHARS); step(job, 'text', c.text); }
          if (c?.type === 'tool_use') { job.tools += 1; job.last_tool = c.name ?? null; step(job, 'tool', c.name ?? 'a tool'); }
        }
      } else if (e?.type === 'result') {
        if (typeof e.total_cost_usd === 'number') job.cost_usd = base + e.total_cost_usd;
        job.turns = (job.turns ?? 0) + (e.num_turns ?? 0);
        job.denials += (e.permission_denials ?? []).length;
        if (typeof e.result === 'string' && e.result) job.text = cut(e.result, TEXT_CHARS);
        if (job.interrupting) { job.interrupting = false; step(job, 'interrupted', 'Interrupted'); }
        else if (e.is_error) job.error = `the turn ended with ${e.subtype ?? 'an error'}${e.result ? `: ${cut(e.result, 300)}` : ''}`;
        // A message sent during the turn is the CLI's to run next (its init says so) or to fold into this one.
        if (job.state === 'working') { job.state = 'idle'; job.queued = Math.max(0, job.queued - 1); }
      }
    };
    p.stdout?.setEncoding?.('utf8');
    p.stdout?.on('data', (c) => { buf += c; let i; while ((i = buf.indexOf('\n')) >= 0) { onLine(buf.slice(0, i)); buf = buf.slice(i + 1); } });
    p.stderr?.on('data', (c) => { err = (err + c).slice(-TAIL); });
    p.stdin?.on?.('error', () => {});
    const finish = (code) => {
      if (procs.get(job.id) !== p) return;
      if (buf.trim()) { onLine(buf); buf = ''; }
      procs.delete(job.id);
      job.exit = code; job.ended = iso(); job.pid = null;
      if (job.state === 'handing') { job.state = 'vscode'; job.handed = now(); job.seen_live = false; }
      else if (job.state !== 'stopped') {
        job.state = code === 0 ? 'ended' : 'failed';
        if (job.state === 'failed' && !job.error) job.error = err.trim() || `claude exited with ${code}`;
      }
      job.onEnd?.();
    };
    p.on('close', finish);
    p.on('error', (e) => { job.error = e.message; finish(null); });
    step(job, 'you', first);
    p.stdin?.write(userLine(first));
  }

  const driving = (id) => { const j = jobs.get(id); if (!j) throw new Error('the cockpit is not driving this session'); return j; };
  const alive = (j) => { if (!procs.has(j.id) || !RUNNING.has(j.state) || j.state === 'handing') throw new Error('this session is not running here'); return procs.get(j.id); };

  return {
    /** A new session in a folder, with the prompt as its first message. */
    start({ cwd, prompt }) {
      const t = textOf(prompt);
      const exe = claude(cwd);
      const id = uuid();
      const job = { id, cwd, title: cut(t, 120), started: iso(), ended: null, state: 'working', text: '', steps: [], tools: 0, last_tool: null, turns: null, cost_usd: null, denials: 0, queued: 0, exit: null, error: null, pid: null };
      jobs.set(id, job);
      run(job, exe, ['-p', ...STREAM, '--session-id', id], t);
      return view(job);
    },
    /** A message for the session: it starts a turn when idle, and waits for the next one when working. */
    send(id, text) {
      const j = driving(id);
      const t = textOf(text);
      const p = alive(j);
      if (j.state === 'working') j.queued += 1; else j.state = 'working';
      step(j, 'you', t);
      p.stdin.write(userLine(t));
      return view(j);
    },
    /** Stop the turn at work; the session waits for the next message. */
    interrupt(id) {
      const j = driving(id);
      const p = alive(j);
      if (j.state !== 'working') throw new Error('it is not working');
      j.interrupting = true;
      requests += 1;
      p.stdin.write(`${JSON.stringify({ type: 'control_request', request_id: `drive-${requests}`, request: { subtype: 'interrupt' } })}\n`);
      return view(j);
    },
    stop,
    /** Hand the session to VS Code: only between turns. Closes stdin and resolves once the process has ended (stopped by
     *  PID after waitMs), so the extension's tab is its only writer. */
    takeover(id) {
      let j;
      try { j = driving(id); alive(j); } catch (e) { return Promise.reject(e); }
      if (j.state !== 'idle') return Promise.reject(new Error('it is working: wait for its turn to end, or interrupt it'));
      const p = procs.get(id);
      j.state = 'handing';
      return new Promise((resolve) => {
        // A process that does not end in time is stopped; one that cannot be stopped stays known, with the reason, and is
        // not handed over (review 1 #6).
        const timer = setTimeout(() => {
          if (procs.get(id) !== p || !j.pid) return;
          if (kill(j.pid) === false) { j.error = `could not stop process ${j.pid}: it was not handed to VS Code`; j.onEnd?.(); return; }
          procs.delete(id); j.state = 'vscode'; j.handed = now(); j.seen_live = false; j.ended = iso(); j.pid = null; j.onEnd?.();
        }, waitMs);
        j.onEnd = () => { clearTimeout(timer); j.onEnd = null; resolve(view(j)); };
        p.stdin.end();
      });
    },
    /** Take a session back into the cockpit (it may be one the cockpit never drove): resume it with -r and this text.
     *  s: the snapshot's session record, read just now. Refused while any process has it open. mode: the permission mode
     *  it had (takeback.mjs permissionModeOf), passed on only from the allowed list (plan 041 slice 5). */
    handback(s, text, { mode = null } = {}) {
      if (!s || !safeId(s.id)) throw new Error('no such session');
      const t = textOf(text);
      if (procs.has(s.id)) throw new Error('the cockpit is still running this session');
      if (s.live) throw new Error('this session is open: close its tab in VS Code first, so it has one writer');
      // Just handed to VS Code: its tab may not have registered yet (review 1 #1). Wait until it was seen live and then
      // closed, or for the grace period when it never showed (the owner did not open it).
      const prev = jobs.get(s.id);
      if (prev?.state === 'vscode' && !prev.seen_live && now() - (prev.handed ?? 0) < GRACE_MS) {
        throw new Error('it has not been seen in VS Code yet: if its tab is open, close it first; otherwise wait a moment and try again');
      }
      const job = prev ?? { id: s.id, cwd: s.cwd, title: '', started: iso(), ended: null, state: 'ended', text: '', steps: [], tools: 0, last_tool: null, turns: null, cost_usd: null, denials: 0, queued: 0, exit: null, error: null, pid: null };
      job.cwd = s.cwd;
      const exe = claude(job.cwd);
      jobs.set(s.id, job);
      run(job, exe, ['-r', s.id, '-p', ...STREAM, ...(MODES.has(mode) ? ['--permission-mode', mode] : [])], t);
      return view(job);
    },
    /** What a hand back would refuse (the message, its folder, its account, claude), asked before the cockpit closes a
     *  VS Code tab to take the session (plan 041 slice 5, review 1 #4). Starts nothing. */
    check(s, text) {
      if (!s || !safeId(s.id)) throw new Error('no such session');
      textOf(text);
      claude(s.cwd);
    },
    /** The server's snapshot after each rebuild: a session handed to VS Code is marked once its tab shows live. */
    observe(sessions) {
      for (const s of sessions ?? []) { const j = jobs.get(s?.id); if (j?.state === 'vscode' && s.live) j.seen_live = true; }
    },
    /** Whether a cockpit process has this session open (plan 017's /api/continue refuses then, review 1 #3). */
    running: (id) => procs.has(id),
    get: (id) => view(jobs.get(id)),
    list: () => [...jobs.values()].map(view),
    stopAll: () => { for (const id of [...procs.keys()]) stop(id); },
  };

  /** Stop the process and its children. False when nothing runs or the kill failed (the reason stays on the job). */
  function stop(id) {
    const j = jobs.get(id);
    if (!j || !procs.has(id)) return false;
    if (j.pid && kill(j.pid) === false) { j.error = `could not stop process ${j.pid}`; return false; }
    j.state = 'stopped'; j.ended = iso(); j.error = null; j.pid = null;
    procs.delete(id);
    j.onEnd?.();
    return true;
  }
}

// cron runner v1 (Engineering OS plan 021). Installed by Core's tools/cron/cron.mjs as <repo>/.claude/crons/run.mjs.
// Self-contained on purpose: Node standard library only and no import from Core, so a project's jobs keep running
// without Engineering OS. Usage: node run.mjs <job> [--check-only]
// A start (from the Task Scheduler) re-checks the job's window, takes the machine-wide lock, fast-forwards the job's
// worktree, triages the open Bitbucket PRs (T1-T7) and runs `claude -p` hidden for each PR to review, one at a time.
// With nothing to review it starts no Claude. Every start writes runs/<job>/<started>.json.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const VERSION = 1;
const API = 'https://api.bitbucket.org/2.0';
const MAX_ATTEMPTS = 2;

/** Denied in every headless run: a job never approves, requests changes or merges. `draft` is added unless the job
 *  sets `publishes: true` (plan 021 D1, D2). Deny rules win over the owner's allow rules; claudeArgs adds rtk twins. */
export const GUARD = {
  always: ['Bash(*approve*)', 'Bash(*request-changes*)', 'Bash(*/merge*)'],
  draft: ['Bash(*post.mjs*)', 'Bash(curl *-X POST*)', 'Bash(curl *-XPOST*)', 'Bash(curl *--request POST*)', 'Bash(curl *-X PUT*)', 'Bash(curl *--data*)',
    'Bash(curl *-d *)', 'Bash(curl *-d@*)', 'Bash(curl *--json*)', 'Bash(curl *-F *)', 'Bash(curl *--form*)', 'PowerShell(*Invoke-RestMethod*)', 'PowerShell(*Invoke-WebRequest*)'],
};

/** Appended to the system prompt of every run (plan 021 D6). */
export const UNATTENDED = 'This is an unattended scheduled job the owner registered; the job file is the owner\'s standing yes for this run (R-SCOPE-01). Do not write a decision sheet, progress report, inbox lesson or run note, and do not wait for an answer. Never approve, request changes or merge. Report what you could not do at the end.';

// --- window ---------------------------------------------------------------------------------------------------------
const DAY = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
const minutes = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + m; };

/** The days of the week a job runs on (0 = Sunday): `daily`, `mon-fri`, `mon,wed,fri`. Null when unreadable. */
export function daysOf(days) {
  if (days === 'daily') return [0, 1, 2, 3, 4, 5, 6];
  const out = new Set();
  for (const part of String(days ?? '').toLowerCase().split(',')) {
    const [a, b] = part.split('-').map((s) => DAY[s.trim()]);
    if (a === undefined || (part.includes('-') && b === undefined)) return null;
    if (b === undefined) out.add(a);
    else for (let d = a; ; d = (d + 1) % 7) { out.add(d); if (d === b) break; }
  }
  return [...out].sort();
}

/** True when `date` is inside the job's days and its window, `to` inclusive (to the end of that minute). */
export function inWindow(job, date) {
  if (!(daysOf(job.days) ?? []).includes(date.getDay())) return false;
  const now = date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60;
  return now >= minutes(job.from) && now < minutes(job.to) + 1;
}

// --- job validation (used by the registrar and at every start) ---------------------------------------------
const SOURCES = ['bitbucket-prs'];
const hhmm = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(s));
export const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
export const everyMin = (s) => { const m = /^(\d+)(m|h)$/.exec(String(s)); return m ? Number(m[1]) * (m[2] === 'h' ? 60 : 1) : null; };
/** The Task Scheduler stops a start after TASK_LIMIT_MIN (cron.mjs ExecutionTimeLimit); the runner keeps a margin. */
export const TASK_LIMIT_MIN = 120;
const RUN_BUDGET_MIN = 110;
const MODES = ['default', 'acceptEdits', 'plan', 'dontAsk'];

/** The reasons a job cannot be registered or started; empty when it can. A secret never goes into a job or its task.
 *  `publishes: true` is the owner's standing request to post comments (R-OUT-01, plan 021 D1); approval stays denied. */
export function validateJob(job, { env = process.env, name, secrets = SECRETS } = {}) {
  const errs = [];
  if (name !== undefined && !/^[a-z0-9][a-z0-9-]{0,40}$/.test(name)) errs.push('name must be lower-case letters, digits and dashes');
  if (job.publishes !== undefined && typeof job.publishes !== 'boolean') errs.push('publishes must be true or false');
  if (!MODES.includes(job.permissionMode ?? 'default')) errs.push(`permissionMode must be one of ${MODES.join(', ')}`);
  if (!Array.isArray(job.allowedTools) || !job.allowedTools.length) errs.push('allowedTools must list the tools the run needs');
  const budget = job.maxBudgetUsd ?? 3, timeout = job.timeoutMin ?? 30, max = job.check?.max ?? 3;
  if (!(budget > 0 && budget <= 20)) errs.push('maxBudgetUsd must be above 0 and at most 20');
  if (!(timeout >= 5 && timeout <= 60)) errs.push('timeoutMin must be 5 to 60');
  if (!(Number.isInteger(max) && max >= 1 && max <= 5)) errs.push('check.max must be 1 to 5');
  if (max * timeout > RUN_BUDGET_MIN) errs.push(`check.max × timeoutMin must stay within ${RUN_BUDGET_MIN} min, inside the task's 2-hour limit`);
  if (job.check?.me && !/^\{[^{}\s]+\}$/.test(job.check.me)) errs.push('check.me must be your account uuid with its braces, as whoami prints it');
  const e = everyMin(job.every);
  if (!e || e < 15) errs.push('every must be like 30m or 3h, at least 15m');
  if (!hhmm(job.from) || !hhmm(job.to) || toMin(job.from) >= toMin(job.to)) errs.push('window: from and to must be HH:MM with from before to');
  if (!daysOf(job.days)) errs.push('days must be daily, mon-fri or a list like mon,wed,fri');
  if (!SOURCES.includes(job.check?.source)) errs.push(`check.source must be one of ${SOURCES.join(', ')}`);
  else if (!job.check.repo || !job.check.me) errs.push('check needs repo (<workspace>/<repo>) and me (your account uuid)');
  if (typeof job.run?.prompt !== 'string' || !job.run.prompt.trim()) errs.push('run.prompt is required');
  // The job may name its project's credential variables (plan 045 D3), the names its project.yaml gives; never a value.
  const names = credentialNames(job.check);
  if (Boolean(job.check?.user_env) !== Boolean(job.check?.token_env)) errs.push('check: name both user_env and token_env, or neither');
  // The named token wherever it is kept (the environment or the secrets file), so a pasted value is caught too.
  const tokens = [env.BITBUCKET_TOKEN, names && secretOf(names.token, env, secrets)].filter((t) => t && t.length >= 8);
  const walk = (v, key) => {
    // A *_env key holds a variable's name, in capitals: anything else may be a value pasted in its place.
    if (key && /_env$/.test(key) && v !== undefined && !VAR_NAME.test(String(v))) errs.push(`${key} must be the name of a variable in capitals, like ACME_BITBUCKET_TOKEN`);
    if (key && !/_env$/.test(key) && /token|password|secret|api.?key|credential/i.test(key)) errs.push(`holds a secret: ${key}`);
    if (typeof v === 'string' && (/\b(ATBB|ATATT)[A-Za-z0-9_-]{10,}/.test(v) || tokens.some((t) => v.includes(t)))) errs.push(`holds a secret value${key ? ` in ${key}` : ''}`);
    if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, Array.isArray(v) ? key : k);
  };
  walk(job, '');
  return errs;
}

// --- triage -----------------------------------------------------------------------------------------------------------
const at = (iso) => (iso ? Date.parse(iso) : NaN);

/** Plan 021 triage. `mine` holds `me`'s root comments ({created_on, inline, open}) and approval date; `entry` is the
 *  PR's state ({reviewed, failed: {head, attempts}}); `headDate` is the head commit's date when there is no state. */
export function decide({ pr, me, mine, entry, headDate }) {
  const r = (reason, review = false) => ({ reason, review });
  if (pr.draft) return r('T1');
  if (pr.author === me) return r('T2');
  if (entry?.failed && entry.failed.head === pr.head && entry.failed.attempts >= MAX_ATTEMPTS) return r('T7');
  if (!mine.roots.length && !mine.approvedOn && !entry?.reviewed) return r('T3', true);
  if (mine.roots.some((c) => c.inline && c.open)) return r('T4');
  if (entry?.reviewed) return entry.reviewed !== pr.head ? r('T5', true) : r('T6');
  const last = Math.max(...mine.roots.map((c) => at(c.created_on)).filter(Number.isFinite), at(mine.approvedOn) || -Infinity);
  return at(headDate) > last ? r('T5', true) : r('T6');
}

async function* pages(http, url) {
  for (let next = url; next; ) { const page = await http(next); yield* page.values ?? []; next = page.next; }
}

const commentsUrl = (repo, id) => `${API}/repositories/${repo}/pullrequests/${id}/comments?pagelen=100&fields=next,values.id,values.user.uuid,values.parent.id,values.inline,values.deleted,values.pending,values.created_on`;

async function myComments(http, repo, id, me) {
  const all = [];
  for await (const c of pages(http, commentsUrl(repo, id))) if (c.user?.uuid === me) all.push(c);
  return all;
}

/** Lists the open PRs of `check.repo` with a reason each, oldest update first, and the ones to review (up to max). */
export async function scanPrs({ check, http, state }) {
  const { repo, me } = check;
  const max = check.max ?? 3;
  const fields = 'next,values.id,values.title,values.draft,values.updated_on,values.author.uuid,values.source.commit.hash,values.participants.user.uuid,values.participants.approved,values.participants.state,values.participants.participated_on';
  const raw = [];
  for await (const p of pages(http, `${API}/repositories/${repo}/pullrequests?state=OPEN&pagelen=50&fields=${fields}`)) raw.push(p);
  raw.sort((a, b) => at(a.updated_on) - at(b.updated_on));
  const prs = [];
  let taken = 0;
  for (const p of raw) {
    const me_ = (p.participants ?? []).find((x) => x.user?.uuid === me && x.approved);
    const pr = { id: p.id, title: p.title, draft: !!p.draft, author: p.author?.uuid, head: p.source?.commit?.hash, updated_on: p.updated_on };
    const entry = state[String(p.id)];
    // T1, T2 and T7 need no comment: decide them before paying for any request.
    const failedTwice = entry?.failed?.head === pr.head && entry.failed.attempts >= MAX_ATTEMPTS;
    let d = pr.draft || pr.author === me || failedTwice ? decide({ pr, me, mine: { roots: [], approvedOn: null }, entry }) : null;
    const mineIds = [];
    if (!d) {
      const comments = await myComments(http, repo, p.id, me);
      mineIds.push(...comments.map((c) => c.id));
      const roots = [];
      // A pending comment is an unpublished draft: the author cannot see it, so it is no review.
      for (const c of comments.filter((x) => !x.parent && !x.deleted && !x.pending)) roots.push({ id: c.id, created_on: c.created_on, inline: !!c.inline, open: false });
      const reviewedBefore = roots.length || me_ || entry?.reviewed;
      if (reviewedBefore) {
        for (const c of roots.filter((x) => x.inline)) {
          const full = await http(`${API}/repositories/${repo}/pullrequests/${p.id}/comments/${c.id}?fields=id,deleted,resolution,inline`);
          c.open = !full.deleted && !full.resolution && !full.inline?.outdated;
          if (c.open) break;
        }
      }
      let headDate = null;
      if (reviewedBefore && !entry?.reviewed && !roots.some((c) => c.open) && pr.head) headDate = (await http(`${API}/repositories/${repo}/commit/${pr.head}?fields=date`)).date ?? null;
      d = decide({ pr, me, mine: { roots, approvedOn: me_?.participated_on ?? null }, entry, headDate });
    }
    if (d.review && taken >= max) d = { reason: 'over max', review: false };
    if (d.review) taken += 1;
    const actedBefore = (p.participants ?? []).some((x) => x.user?.uuid === me && (x.approved || x.state === 'changes_requested'));
    prs.push({ id: pr.id, title: pr.title, head: pr.head, reason: d.reason, review: d.review, mineIds, actedBefore });
  }
  return { prs: prs.map(({ mineIds, actedBefore, ...x }) => x), items: prs.filter((x) => x.review) };
}

// --- claude -----------------------------------------------------------------------------------------------------------
const fill = (s, item) => String(s).replaceAll('{id}', String(item.id));

/** The owner's rtk hook rewrites `git fetch …` as `rtk git fetch …` before the permission check, so each Bash rule
 *  also gets its rtk twin; a rule that starts with `*` already matches both. */
const withRtk = (rules) => rules.flatMap((r) => {
  const m = /^Bash\((.*)\)$/.exec(r);
  return m && !m[1].startsWith('*') && !m[1].startsWith('rtk ') ? [r, `Bash(rtk ${m[1]})`] : [r];
});

/** The arguments of one headless run; the prompt goes on stdin, never on the command line. Variadic lists last. */
export function claudeArgs(job, item) {
  const deny = withRtk([...GUARD.always, ...(job.publishes ? [] : GUARD.draft), ...(job.disallowedTools ?? [])]);
  return [
    '-p', '--output-format', 'stream-json', '--verbose',
    '--permission-mode', job.permissionMode ?? 'default',
    '--max-budget-usd', String(job.maxBudgetUsd ?? 3),
    '--append-system-prompt', UNATTENDED,
    ...(job.run?.agent ? ['--agent', job.run.agent] : []),
    '--allowedTools', ...withRtk(job.allowedTools ?? []),
    '--disallowedTools', ...deny,
  ];
}

/** The claude executable without a shell (same search as Core's cockpit, repeated here: the runner imports nothing). */
export function findClaude({ env = process.env, exists = fs.existsSync } = {}) {
  if (env.CLAUDE_BIN) return env.CLAUDE_BIN;
  const win = process.platform === 'win32';
  for (const dir of String(env.PATH ?? env.Path ?? '').split(win ? ';' : ':').filter(Boolean)) {
    if (!win) { if (exists(path.join(dir, 'claude'))) return path.join(dir, 'claude'); continue; }
    if (exists(path.join(dir, 'claude.exe'))) return path.join(dir, 'claude.exe');
    const native = path.join(dir, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe');
    if (exists(path.join(dir, 'claude.cmd')) && exists(native)) return native;
  }
  return null;
}

const killTree = (pid) => {
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
  else try { process.kill(pid, 'SIGTERM'); } catch { /* gone */ }
};

/** The environment of every child: no Claude session markers, and git never prompts (a credential window would break
 *  R-OPS-03 and stall the run). */
function childEnv() {
  const env = { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' };
  for (const k of ['CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'CLAUDE_CODE_SSE_PORT']) delete env[k];
  return env;
}

/** The fields a stream-json `result` event gives. The final message is kept on success too: a scheduled job that stops
 *  on a blocker ends with it as its last message (R-ASK-01), and without it the record would only say `ran`. */
export function resultOf(e) {
  return {
    turns: e.num_turns ?? null,
    cost: e.total_cost_usd ?? null,
    denials: (e.permission_denials ?? []).map((d) => `${d.tool_name}${d.tool_input?.command ? `(${d.tool_input.command})` : ''}`),
    error: e.is_error ? String(e.result || e.subtype || 'error').slice(0, 500) : null,
    final: typeof e.result === 'string' && e.result.trim() ? e.result.trim().slice(-500) : null,
  };
}

/** Runs claude hidden, prompt on stdin, and reads its stream-json; kills the process tree on timeout (R-OPS-01). A
 *  grandchild that survives the kill may hold the pipes open, so after a kill the run ends on 'exit' plus a grace. */
export function runClaude({ args, cwd, input, timeoutMs }) {
  const exe = findClaude();
  if (!exe) return Promise.resolve({ exit: null, error: 'claude was not found (set CLAUDE_BIN)', denials: [] });
  return new Promise((resolve) => {
    const out = { exit: null, session: null, turns: null, cost: null, denials: [], error: null, final: null, timedOut: false };
    const p = spawn(exe, args, { cwd, windowsHide: true, env: childEnv(), stdio: ['pipe', 'pipe', 'pipe'] });
    p.stdout.setEncoding('utf8');
    p.stderr.setEncoding('utf8');
    let buf = '', err = '', done = false;
    const end = (code) => { if (done) return; done = true; clearTimeout(timer); if (buf) onLine(buf); out.exit = code; if (code && !out.error) out.error = err.trim().slice(-500) || `exit ${code}`; resolve(out); };
    const timer = setTimeout(() => {
      out.timedOut = true;
      killTree(p.pid);
      p.on('exit', (code) => setTimeout(() => { p.stdout.destroy(); p.stderr.destroy(); end(code); }, 5000));
    }, timeoutMs);
    const onLine = (l) => {
      let e; try { e = JSON.parse(l); } catch { return; }
      if (e.session_id) out.session = e.session_id;
      if (e.type === 'result') {
        const r = resultOf(e);
        Object.assign(out, { turns: r.turns, cost: r.cost, denials: r.denials, final: r.final });
        if (r.error) out.error = r.error;
      }
    };
    p.stdout.on('data', (d) => { buf += d; const lines = buf.split('\n'); buf = lines.pop(); lines.forEach(onLine); });
    p.stderr.on('data', (d) => { err = (err + d).slice(-2000); });
    p.on('error', (e) => { out.error = e.message; end(null); });
    p.on('close', (code) => end(code));
    p.stdin.on('error', (e) => { out.error = `stdin: ${e.message}`; });
    p.stdin.end(input);
  });
}

// --- lock, files ------------------------------------------------------------------------------------------------------
const pidAlive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };

const STALE_MS = (TASK_LIMIT_MIN + 10) * 60000; // no start outlives the task limit, so an older lock is a leftover

/** One job reviews at a time on this machine. Returns a release function, or null while a holder has it. A lock is
 *  a leftover when it is older than the task limit (Windows reuses PIDs) or its holder is gone; an unreadable lock is
 *  a starter still writing it unless it is that old. A leftover is moved aside with an atomic rename, so two starters
 *  never both take it. */
export function takeLock(file, { pid = process.pid, isAlive = pidAlive, now = () => new Date() } = {}) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  for (let i = 0; i < 3; i += 1) {
    try {
      fs.writeFileSync(file, JSON.stringify({ pid, started: now().toISOString() }), { flag: 'wx' });
      return () => { try { if (JSON.parse(fs.readFileSync(file, 'utf8')).pid === pid) fs.unlinkSync(file); } catch { /* gone */ } };
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      let holder = null, since = NaN;
      try { ({ pid: holder, started: since } = JSON.parse(fs.readFileSync(file, 'utf8'))); since = Date.parse(since); } catch { /* being written */ }
      if (!Number.isFinite(since)) { try { since = fs.statSync(file).mtimeMs; } catch { continue; } }
      const old = now().getTime() - since > STALE_MS;
      if (!old && (!holder || isAlive(holder))) return null;
      const aside = `${file}.stale-${pid}-${i}`;
      try { fs.renameSync(file, aside); fs.rmSync(aside, { force: true }); } catch { /* another starter moved it */ }
    }
  }
  return null;
}

const readJson = (file, fallback) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; } };
const writeJson = (file, v) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, `${JSON.stringify(v, null, 2)}\n`); };
const stamp = (d) => d.toISOString().replace(/[:.]/g, '-');

function gitSync(args, cwd) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', windowsHide: true, timeout: 120000, env: childEnv() });
  return { status: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
}

// --- Bitbucket --------------------------------------------------------------------------------------------------------
const VAR_NAME = /^[A-Z][A-Z0-9_]*$/;
// Engineering OS's local secrets file (Core tools/lib/secrets.mjs); read here too, as this runner imports nothing.
const SECRETS = path.join(os.homedir(), '.config', 'engineering-os', 'secrets.env');

/** The credential variables a job names (check.user_env and check.token_env), or null when it names none. */
export function credentialNames(check) {
  return check?.user_env && check?.token_env ? { user: String(check.user_env), token: String(check.token_env) } : null;
}

/** One variable: set in the environment, else a KEY=value line of the secrets file; null when neither has it. */
function secretOf(name, env, file) {
  if (env[name]) return env[name];
  let text = '';
  try { text = fs.readFileSync(file, 'utf8'); } catch { return null; }
  for (const line of text.replace(/^﻿/, '').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m?.[1] === name) return m[2].replace(/^(["'])(.*)\1$/, '$2') || null;
  }
  return null;
}

/** Bitbucket credentials. A job that names its project's variables (plan 045 D3) gets those or none: never the
 *  generic ones, which another company's job may share. A job file from before names nothing, and gets
 *  BITBUCKET_USER/BITBUCKET_TOKEN, else ~/.netrc, as the owner's other tools read them. */
export function credentials({ env = process.env, netrc = path.join(os.homedir(), '.netrc'), secrets = SECRETS, names = null } = {}) {
  if (names) {
    const user = secretOf(names.user, env, secrets);
    const password = secretOf(names.token, env, secrets);
    return user && password ? { user, password } : null;
  }
  if (env.BITBUCKET_USER && env.BITBUCKET_TOKEN) return { user: env.BITBUCKET_USER, password: env.BITBUCKET_TOKEN };
  let text = '';
  try { text = fs.readFileSync(netrc, 'utf8'); } catch { return null; }
  const t = text.split(/\s+/).filter(Boolean);
  const machines = {};
  let cur = null;
  for (let i = 0; i < t.length; i += 1) {
    if (t[i] === 'machine') cur = machines[t[++i]] = {};
    else if (cur && t[i] === 'login') cur.user = t[++i];
    else if (cur && t[i] === 'password') cur.password = t[++i];
  }
  const m = machines['api.bitbucket.org'] ?? machines['bitbucket.org'];
  return m?.user && m?.password ? m : null;
}

const missing = (names) => (names ? `set ${names.user} and ${names.token} (the job's check.user_env and check.token_env) as user variables or in ${SECRETS}` : 'BITBUCKET_USER/BITBUCKET_TOKEN or ~/.netrc');

function bitbucketHttp(names = null) {
  const c = credentials({ names });
  if (!c) throw new Error(`no Bitbucket credentials: ${missing(names)}`);
  const auth = `Basic ${Buffer.from(`${c.user}:${c.password}`).toString('base64')}`;
  return async (url) => {
    const r = await fetch(url, { headers: { Authorization: auth, Accept: 'application/json' } });
    if (!r.ok) throw new Error(`Bitbucket ${r.status} on ${new URL(url).pathname}`);
    return r.json();
  };
}

// --- a run ------------------------------------------------------------------------------------------------------------
/** One start of a job. Every dependency is injectable for tests. Returns the run record it wrote. */
export async function runJob({ jobDir, name, now = () => new Date(), http, git = gitSync, runClaude: run = runClaude, lockFile = path.join(os.homedir(), '.claude', 'crons', 'lock'), lock = takeLock }) {
  const started = now();
  const rec = { job: name, runner: VERSION, started: started.toISOString(), ended: null, outcome: null, reason: null, prs: [], items: [] };
  const stateFile = path.join(jobDir, 'state', `${name}.json`);
  const runDir = path.join(jobDir, 'runs', name);
  const finish = () => { rec.ended = now().toISOString(); writeJson(path.join(runDir, `${stamp(started)}.json`), rec); return rec; };

  // The job file may have been edited after `sync`: every start checks it again.
  const job = readJson(path.join(jobDir, `${name}.json`), null);
  const errs = job ? validateJob(job, { name }) : ['the job file is missing or not JSON'];
  if (errs.length) { rec.outcome = 'error'; rec.reason = errs.join('; '); return finish(); }
  if (!inWindow(job, started)) { rec.outcome = 'outside window'; return finish(); }
  const release = lock(lockFile);
  if (!release) { rec.outcome = 'busy'; rec.reason = 'another job holds the lock'; return finish(); }
  try {
    const cwd = path.resolve(jobDir, '..', '..', job.cwd ?? '.');
    if (job.cwd) {
      const fetched = git(['fetch', '--quiet'], cwd);
      const merged = fetched.status === 0 ? git(['merge', '--ff-only', '--quiet'], cwd) : fetched;
      if (merged.status !== 0) { rec.outcome = 'skipped'; rec.reason = `cannot fast-forward ${cwd}: ${String(merged.stderr ?? '').trim().slice(0, 300)}`; return finish(); }
    }
    const state = readJson(stateFile, {});
    const { prs, items } = await scanPrs({ check: job.check, http, state });
    rec.prs = prs;
    if (!items.length) { rec.outcome = 'idle'; return finish(); }
    const timeout = (job.timeoutMin ?? 30) * 60000;
    for (const item of items) {
      // An item that could still be running when the Task Scheduler stops the start is left for the next window.
      if (now().getTime() - started.getTime() + timeout > RUN_BUDGET_MIN * 60000) { rec.reason = `stopped before #${item.id}: it could outrun the task limit`; break; }
      const itemStart = now();
      const res = await run({ args: claudeArgs(job, item), cwd, input: fill(job.run.prompt, item), timeoutMs: timeout });
      const key = String(item.id);
      const drafts = [];
      for (const rel of job.run.drafts ?? []) {
        const src = path.resolve(cwd, fill(rel, item));
        try {
          if (!fs.statSync(src).isFile() || fs.statSync(src).mtimeMs < itemStart.getTime()) continue; // not this run's
          const dst = path.join(runDir, stamp(started), key, path.basename(src));
          fs.mkdirSync(path.dirname(dst), { recursive: true });
          fs.copyFileSync(src, dst);
          drafts.push(path.relative(jobDir, dst));
        } catch { /* no draft */ }
      }
      // A session can exit 0 having been denied every step: a job that names drafts reviewed only when it wrote one.
      const noDraft = res.exit === 0 && !res.error && (job.run.drafts ?? []).length > 0 && !drafts.length;
      const error = res.error ?? (noDraft ? 'no draft written: the review did not finish' : null);
      // The review is paid for: its state and record are written before anything that can fail.
      const ok = res.exit === 0 && !res.timedOut && !error;
      const prev = state[key] ?? {};
      state[key] = ok
        ? { reviewed: item.head, at: now().toISOString() }
        : { ...prev, failed: { head: item.head, attempts: prev.failed?.head === item.head ? prev.failed.attempts + 1 : 1 } };
      writeJson(stateFile, state);
      const entry = { id: item.id, head: item.head, session: res.session ?? null, exit: res.exit, timedOut: !!res.timedOut, turns: res.turns ?? null, cost: res.cost ?? null, denials: res.denials ?? [], error, final: res.final ?? null, breach: false, drafts };
      rec.items.push(entry);
      for (const rel of job.run.cleanup ?? []) {
        const wt = path.resolve(cwd, fill(rel, item));
        if (fs.existsSync(wt)) git(['worktree', 'remove', '--force', wt], cwd);
      }
      git(['worktree', 'prune'], cwd);
      // No approval or request for changes by `me` may have appeared; in draft mode, no comment either.
      try {
        const posted = job.publishes ? false : (await myComments(http, job.check.repo, item.id, job.check.me)).some((c) => !item.mineIds.includes(c.id));
        const pr = await http(`${API}/repositories/${job.check.repo}/pullrequests/${item.id}?fields=participants.user.uuid,participants.approved,participants.state`);
        const acted = (pr.participants ?? []).some((x) => x.user?.uuid === job.check.me && (x.approved || x.state === 'changes_requested'));
        entry.breach = posted || (acted && !item.actedBefore);
      } catch (e) { entry.breach = 'unknown'; entry.error = entry.error ?? `breach check: ${String(e?.message ?? e).slice(0, 200)}`; }
      if (entry.breach === true) { rec.reason = `stopped after #${item.id}: ${job.publishes ? 'approved or requested changes' : 'something was posted or approved in draft mode'}`; break; }
    }
    rec.outcome = rec.items.some((i) => i.breach === true) ? 'breach' : rec.items.some((i) => i.error || i.timedOut || i.exit !== 0) ? 'failed' : 'ran';
    return finish();
  } catch (e) {
    rec.outcome = 'error'; rec.reason = String(e?.message ?? e).slice(0, 500);
    return finish();
  } finally {
    release();
  }
}

// --- main -------------------------------------------------------------------------------------------------------------
async function main(argv) {
  const name = argv.find((a) => !a.startsWith('--'));
  if (!name) { console.error('usage: node run.mjs <job> [--check-only]'); return 2; }
  const jobDir = path.dirname(fileURLToPath(import.meta.url));
  if (argv.includes('--check-only')) {
    const job = JSON.parse(fs.readFileSync(path.join(jobDir, `${name}.json`), 'utf8'));
    const { prs } = await scanPrs({ check: job.check, http: bitbucketHttp(credentialNames(job.check)), state: readJson(path.join(jobDir, 'state', `${name}.json`), {}) });
    for (const p of prs) console.log(`${p.id}\t${p.reason}\t${p.review ? 'review' : 'skip'}\t${p.title ?? ''}`);
    return 0;
  }
  let http;
  // The job's own variables when it names them; an unreadable job file is runJob's to report.
  try { http = bitbucketHttp(credentialNames(readJson(path.join(jobDir, `${name}.json`), {}).check)); } catch (e) { http = async () => { throw e; }; }
  const rec = await runJob({ jobDir, name, http });
  console.log(`${rec.outcome}${rec.reason ? `: ${rec.reason}` : ''}`);
  return ['error', 'failed', 'breach'].includes(rec.outcome) ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
}

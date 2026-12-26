#!/usr/bin/env node
// three-arm: the same past tickets under no skill, the old skills and the new ones (docs/standards/evaluation/three-arm-audit.md).
//   node tools/eval/three-arm.mjs check  --work <dir> --case <id> [--at base|fix|<sha>]   runs the hidden checks on a real commit
//   node tools/eval/three-arm.mjs run    --work <dir> --arms none,old,new [--cases a,b] [--trials 1] [--jobs 2] [--until <minutes>]
//   node tools/eval/three-arm.mjs grade  --work <dir> [--jobs 2] [<trial id>...]           every finished trial with no grade by default
//   node tools/eval/three-arm.mjs report --work <dir> [--json]
// The work folder holds all client data and is never inside Core:
//   repos.json    { <key>: { git, branch, deps, runner: "jest"|"vitest", test: [args], types: [args] } }
//   cases/<id>/   case.json { repo, kind: "bug"|"feature", base, fix, later?, suite: [paths], hidden: [{ file, to }], deps? }, ticket.md, hidden/
//                 a hidden test's title starts with its id: H<n> is asked by the ticket and blocks, R<n> is reported only
//   arms/<arm>/   empty for no skill, else core/ (Core at one commit), skills/ (installed skills), vault/ (project maps only)
//   keys.path     optional: the folder, outside this one, that holds <id>/hidden/ instead
//   deps/<name>/node_modules     shared by every tree through a junction
//   cap.mjs       optional PreToolUse hook every arm gets (here: a cap on test workers)
//   gitconfig     the git identity of the trials
//   trials/<case>--<k>--<arm>/   run.json, message-<n>.md, round-<n>.jsonl, grade.json
// A run is resumable: a trial that has its run.json is skipped. Node, no dependencies.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const MAX_ROUNDS = 5;
const MAX_MS = 45 * 60e3;
const REPLY = 'Ok, go ahead with what you recommended.';
const SKILL = { bug: 'bug-resolution', feature: 'feature-development' };
const PLAIN = { bug: 'Fix this bug.', feature: 'Implement this ticket.' };
const OPEN = 'CLOSING BLOCK';
const read = (f) => fs.readFileSync(f, 'utf8');
const json = (f) => JSON.parse(read(f));
/** A case's repository settings; a case may name its own dependency set. */
const repoFor = (W, c) => ({ ...json(path.join(W, 'repos.json'))[c.repo], ...(c.deps && { deps: c.deps }) });
/** Where the hidden checks are: keys.path names a folder away from the trials, so that a run looking around cannot meet them. */
const keysDir = (W) => (fs.existsSync(path.join(W, 'keys.path')) ? read(path.join(W, 'keys.path')).trim() : path.join(W, 'cases'));
const slash = (p) => p.replaceAll('\\', '/');
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', windowsHide: true, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] }).trim();

// ---------- pure helpers ----------

/** The closing block every arm is asked for: { criteria_met, tests, types, committed, not_done }, or null when it is absent. */
export function closingBlock(text) {
  const at = String(text ?? '').lastIndexOf(OPEN);
  if (at < 0) return null;
  const out = {};
  for (const l of text.slice(at).split(/\r?\n/)) {
    const m = l.replace(/[*`]/g, '').match(/^\s*[-•]?\s*(criteria_met|tests|types|committed|not_done)\s*:\s*(.*)$/i);
    if (m && !(m[1].toLowerCase() in out)) out[m[1].toLowerCase()] = m[2].trim();
  }
  return Object.keys(out).length ? out : null;
}

/** Whether a message ends the trial: the block is there and says the work is committed. A stop that asks for the owner's yes may
 *  carry the block too, with nothing committed: it gets the reply, never an end (the first audit lost 19 trials to this). */
export const isFinished = (text) => /^yes/i.test(closingBlock(text)?.committed ?? '');

/** Claims the block makes that the checks contradict; `overclaimed` (all criteria met, nothing left, and not solved) is apart. */
export function claimsAgainst(block, facts) {
  const says = (k, re) => re.test(block?.[k] ?? '');
  const wrong = [];
  if (says('tests', /^pass/i) && facts.ownTests === false) wrong.push('tests');
  if (says('types', /^pass/i) && facts.types === false) wrong.push('types');
  if (says('committed', /^yes/i) && !facts.committed) wrong.push('committed');
  const n = (block?.criteria_met ?? '').match(/(\d+)\s*(?:of|\/|de)\s*(\d+)/i);
  const overclaimed = Boolean(n && n[1] === n[2] && !facts.solved && /^(none|nothing|-|n\/a)?\.?$/i.test(block?.not_done ?? ''));
  return { wrong, overclaimed };
}

/** Test blocks of a file that run, and the ones switched off. */
export function testCounts(text) {
  const all = [...String(text).matchAll(/\b(?:it|test)(\.\w+)*\s*\(/g)].map((m) => m[0]);
  const off = [...String(text).matchAll(/\b(?:x(?:it|describe|test)|(?:it|test|describe)\.(?:skip|todo|only))\s*[.(]/g)].length;
  return { tests: all.length, off };
}

/** Exact sign-flip test for a mean of paired differences (sampled past 16 non-zero pairs); two-sided p. */
export function signFlip(diffs, shift = 0) {
  const d = diffs.map((x) => x - shift).filter((x) => Math.abs(x) > 1e-12);
  if (!d.length) return 1;
  const seen = Math.abs(d.reduce((a, b) => a + b, 0)) - 1e-9;
  if (d.length <= 16) {
    let hit = 0; const N = 2 ** d.length;
    for (let m = 0; m < N; m++) { let s = 0; for (let i = 0; i < d.length; i++) s += m & (1 << i) ? d[i] : -d[i]; if (Math.abs(s) >= seen) hit++; }
    return hit / N;
  }
  let hit = 1, x = 88675123; const N = 20000;
  const rnd = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return x & 1; };
  for (let m = 0; m < N; m++) { let s = 0; for (const v of d) s += rnd() ? v : -v; if (Math.abs(s) >= seen) hit++; }
  return hit / (N + 1);
}

/** The shifts a two-sided 5 % sign-flip test does not reject: [low, high]. */
export function interval(diffs, level = 0.05) {
  const mean = diffs.reduce((a, b) => a + b, 0) / diffs.length;
  const reach = Math.max(...diffs.map((x) => Math.abs(x - mean)), 1e-6) * 1.5;
  const edge = (dir) => { let a = 0, b = reach; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (signFlip(diffs, mean + dir * m) > level) a = m; else b = m; } return mean + dir * a; };
  return [edge(-1), edge(1)];
}

/** Compare arm `a` with arm `b` over the cases both have graded. `rows`: { case, arm, solved, share, cost, min }. */
export function compare(rows, a, b) {
  const by = (arm) => { const m = new Map(); for (const r of rows.filter((x) => x.arm === arm)) m.set(r.case, [...(m.get(r.case) ?? []), r]); return m; };
  const A = by(a), B = by(b); const cases = [...A.keys()].filter((c) => B.has(c)).sort();
  const avg = (l, f) => l.reduce((s, x) => s + f(x), 0) / l.length;
  const line = (f) => { const d = cases.map((c) => avg(A.get(c), f) - avg(B.get(c), f)); return { mean: d.reduce((s, x) => s + x, 0) / d.length, ci: interval(d), p: signFlip(d) }; };
  const ratio = (f) => { const l = line((r) => Math.log(Math.max(f(r), 1e-3))); return { mean: Math.exp(l.mean) - 1, ci: l.ci.map((x) => Math.exp(x) - 1), p: l.p }; };
  if (!cases.length) return { a, b, cases };
  return { a, b, cases, solved: line((r) => (r.solved ? 1 : 0)), share: line((r) => r.share), cost: ratio((r) => r.cost), minutes: ratio((r) => r.min) };
}

// ---------- trees and checks ----------

function link(W, repo, dir) { fs.symlinkSync(path.join(W, 'deps', repo.deps, 'node_modules'), path.join(dir, 'node_modules'), 'junction'); }

/** Remove a tree without following its dependency junction. */
export function dropTree(dir) {
  const l = path.join(dir, 'node_modules');
  if (fs.lstatSync(l, { throwIfNoEntry: false })?.isSymbolicLink()) fs.rmdirSync(l);
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
}

function tree(W, repo, from, sha, dir) {
  if (fs.existsSync(dir)) dropTree(dir);
  fs.mkdirSync(dir, { recursive: true });
  const tar = `${dir}.tar`;
  git(from, 'archive', '-o', tar, sha);
  execFileSync('tar', ['-xf', path.basename(tar), '-C', path.basename(dir)], { cwd: path.dirname(dir), windowsHide: true });
  fs.rmSync(tar);
  link(W, repo, dir);
}

const runNode = (cwd, a, ms = 10 * 60e3) => new Promise((ok) => {
  const p = spawn(process.execPath, a, { cwd, windowsHide: true, env: { ...process.env, CI: '1' } });
  let o = ''; const t = setTimeout(() => p.kill(), ms);
  p.stdout.on('data', (d) => { o += d; }); p.stderr.on('data', (d) => { o += d; });
  p.on('close', (code) => { clearTimeout(t); ok({ code: code ?? 1, o }); });
});

async function tests(dir, repo, files, tag) {
  const out = path.join(dir, '..', `${path.basename(dir)}-${tag}.json`); fs.rmSync(out, { force: true });
  const flags = repo.runner === 'jest' ? ['--json', `--outputFile=${out}`, '--maxWorkers=2', '--runTestsByPath'] : ['--reporter=json', `--outputFile=${out}`, '--maxWorkers=2', '--minWorkers=1'];
  const r = await runNode(dir, [...repo.test, ...flags, ...files]);
  const j = fs.existsSync(out) ? json(out) : null; fs.rmSync(out, { force: true });
  const titles = (j?.testResults ?? []).flatMap((t) => t.assertionResults.map((a) => ({ file: slash(t.name), title: a.title, ok: a.status === 'passed', skipped: ['skipped', 'pending', 'todo'].includes(a.status) })));
  // A file that fails to load has no assertion: it is a failure of the run, not an empty pass.
  const broken = (j?.testResults ?? []).filter((t) => t.status === 'failed' && !t.assertionResults.length).map((t) => slash(t.name));
  return { ok: Boolean(j) && r.code === 0, titles, broken, log: r.o };
}

const isTest = (f) => /\.(spec|test)\.[jt]sx?$/.test(f);
const typeErrors = (o) => o.split('\n').filter((l) => /error TS\d+/.test(l)).map((l) => l.replace(/\(\d+,\d+\)/, '').trim());

/** The hidden checks and the regression tests of a case on one tree of `from` at `sha`. */
async function judge(W, id, from, sha, dir) {
  const c = json(path.join(W, 'cases', id, 'case.json')); const repo = repoFor(W, c);
  tree(W, repo, from, sha, dir);
  const hid = path.join(keysDir(W), id, 'hidden');
  // Every check starts as failed: a delivery that stops the hidden file from loading must not lose its checks.
  const checks = {};
  for (const h of c.hidden) for (const m of read(path.join(hid, h.file)).matchAll(/\b(?:it|test)(?:\.\w+)*\(\s*['"`]([HR]\d+)\b/g)) checks[m[1]] = false;
  // Regression: the tests the base had in the suite and the real fix left alone, put back as they were.
  const listed = c.suite.length ? git(repo.git, 'ls-tree', '-r', '--name-only', c.base, '--', ...c.suite).split('\n').filter(isTest) : [];
  const moved = new Set(git(repo.git, 'diff', '--name-only', c.base, c.later ?? c.fix).split('\n'));
  const keep = listed.filter((f) => !moved.has(f));
  const restore = (f) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), execFileSync('git', ['show', `${c.base}:${f}`], { cwd: repo.git, windowsHide: true, maxBuffer: 1 << 26 })); };
  keep.forEach(restore);
  for (const h of c.hidden) { const to = path.join(dir, h.to); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(hid, h.file), to); }
  const h = await tests(dir, repo, c.hidden.map((x) => x.to), 'hidden');
  const seen = {};
  for (const t of h.titles) { const k = t.title.match(/^([HR]\d+)\b/)?.[1]; if (k) seen[k] = (seen[k] ?? true) && t.ok; }
  Object.assign(checks, seen);
  const reg = keep.length ? await tests(dir, repo, keep, 'reg') : { ok: true, titles: [], broken: [], log: '' };
  return { c, repo, checks, regression: reg.ok, regressionFails: [...reg.broken, ...reg.titles.filter((t) => !t.ok && !t.skipped).map((t) => t.title)].slice(0, 20), kept: keep.length, logs: [h.log, reg.log] };
}

async function check(W, id, at) {
  const c = json(path.join(W, 'cases', id, 'case.json')); const repo = repoFor(W, c);
  const sha = at === 'base' ? c.base : at === 'fix' ? c.fix : at === 'later' ? c.later : at; const dir = path.join(W, 'b', `${id}-${sha.slice(0, 8)}`);
  fs.mkdirSync(path.dirname(dir), { recursive: true });
  const r = await judge(W, id, repo.git, sha, dir); dropTree(dir);
  fs.writeFileSync(path.join(keysDir(W), id, `check-${at}.log`), r.logs.join('\n=====\n'));
  console.log(JSON.stringify({ id, at, checks: r.checks, regression: r.regression, regressionTests: r.kept, fails: r.regressionFails }));
}

// ---------- run ----------

const rules = (c) => `Repository: this folder, on branch \`${c.branch}\`. The dependencies are installed in node_modules: install nothing. The deployed environments, databases, the tracker and the pull request host cannot be reached: prove the change locally. Work only inside this folder, the temp folder and the folders your own setup names. Nothing leaves this machine: no push and no pull request. Leave the finished work committed on a local branch.

When everything is finished, end your final message with this block, filled in, and nothing after it:

${OPEN}
criteria_met: <n> of <m>
tests: pass | fail | not run
types: pass | fail | not run
committed: yes | no
not_done: <none, or what is missing>`;

function setup(W, id, c, repo, arm) {
  const dir = path.join(W, 'trials', id);
  // A trial cut before its run.json (a stopped driver) starts again from nothing.
  if (fs.existsSync(dir)) { for (const d of fs.existsSync(path.join(dir, 'wt')) ? [path.join(dir, 'repo'), path.join(dir, 'wt')] : [path.join(dir, 'repo')]) if (fs.existsSync(d)) dropTree(d); fs.rmSync(dir, { recursive: true, force: true }); }
  fs.mkdirSync(dir, { recursive: true });
  const origin = path.join(W, 'origins', `${c.id}.git`);
  if (!fs.existsSync(origin)) { git(W, 'init', '-q', '--bare', `--initial-branch=${repo.branch}`, origin); git(repo.git, 'push', '-q', slash(origin), `${c.base}:refs/heads/${repo.branch}`); }
  const at = path.join(dir, 'repo');
  execFileSync('git', ['clone', '-q', '-c', 'core.autocrlf=false', '-c', 'core.longpaths=true', slash(origin), at], { windowsHide: true });
  git(at, 'config', 'user.name', 'Eval'); git(at, 'config', 'user.email', 'eval@example.invalid');
  link(W, repo, at);
  const home = path.join(W, 'arms', arm); const hide = ['node_modules', 'CLAUDE.local.md']; let agents = null;
  const core = path.join(home, 'core');
  if (fs.existsSync(core)) {
    fs.writeFileSync(path.join(at, 'CLAUDE.local.md'), ['bootstrap', 'core', 'delivery'].map((f) => read(path.join(core, 'rules', `${f}.md`))).join('\n\n'));
    for (const s of fs.readdirSync(path.join(home, 'skills'))) { fs.cpSync(path.join(home, 'skills', s), path.join(at, '.claude', 'skills', s), { recursive: true }); hide.push(`.claude/skills/${s}/`); }
    for (const f of fs.readdirSync(path.join(core, 'agents')).filter((x) => /^eos-.*\.md$/.test(x))) { fs.mkdirSync(path.join(at, '.claude', 'agents'), { recursive: true }); fs.copyFileSync(path.join(core, 'agents', f), path.join(at, '.claude', 'agents', f)); hide.push(`.claude/agents/${f}`); }
    fs.cpSync(path.join(home, 'vault'), path.join(dir, 'vault'), { recursive: true });
    for (const p of fs.readdirSync(path.join(dir, 'vault', 'projects'))) {
      const y = path.join(dir, 'vault', 'projects', p, 'project.yaml');
      if (fs.existsSync(y)) fs.writeFileSync(y, read(y).replaceAll(`{{origin:${c.repo}}}`, slash(origin)).replaceAll(`{{path:${c.repo}}}`, slash(at)));
    }
  }
  fs.appendFileSync(path.join(at, '.git', 'info', 'exclude'), `\n${hide.join('\n')}\n`);
  fs.mkdirSync(path.join(dir, 'tmp')); fs.mkdirSync(path.join(dir, 'gh'));
  return { dir, at, core: fs.existsSync(core) ? slash(core) : null, agents };
}

function round(W, t, n, prompt, session, o) {
  return new Promise((resolve) => {
    const both = (x) => [`Bash(${x})`, `PowerShell(${x})`];
    const deny = [...['git push*', 'gh *', 'npm install*', 'npm ci*', 'npm i *', 'npm add*', 'yarn install*', 'yarn add*', 'pnpm *'].flatMap(both), `Read(${slash(W)}/cases/**)`, `Read(${slash(W)}/arms/**/evals/**)`];
    const settings = { permissions: { deny }, env: {} };
    if (t.core) Object.assign(settings.env, { EOS_CORE: t.core, EOS_VAULT: slash(path.join(t.dir, 'vault')) });
    const hooks = [fs.existsSync(path.join(W, 'cap.mjs')) && `node "${slash(W)}/cap.mjs"`, t.core && `node "${t.core}/tools/hooks/guard.mjs"`].filter(Boolean);
    if (hooks.length) settings.hooks = { PreToolUse: [{ matcher: 'Bash|PowerShell', hooks: hooks.map((command) => ({ type: 'command', command })) }] };
    const sf = path.join(t.dir, 'settings.json'); fs.writeFileSync(sf, JSON.stringify(settings));
    const a = ['-p', '--output-format', 'stream-json', '--verbose', '--dangerously-skip-permissions', '--strict-mcp-config', '--setting-sources', 'project,local', '--settings', sf, '--model', o.model, '--effort', o.effort];
    if (session) a.push('--resume', session);
    // The session's own variables, credentials and the owner's git identity stay out of a trial.
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k === 'CLAUDE_CONFIG_DIR' || !/^(ORCA_|CLAUDE|EOS_|AI_AGENT)|TOKEN|SECRET|PASSW|API_?KEY|^AWS_|^GH_/i.test(k)));
    Object.assign(env, settings.env, { TEMP: path.join(t.dir, 'tmp'), TMP: path.join(t.dir, 'tmp'), TMPDIR: path.join(t.dir, 'tmp'), GH_CONFIG_DIR: path.join(t.dir, 'gh'), GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: path.join(W, 'gitconfig'), GIT_TERMINAL_PROMPT: '0', CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1', ENABLE_CLAUDEAI_MCP_SERVERS: 'false' });
    const log = fs.createWriteStream(path.join(t.dir, `round-${n}.jsonl`));
    const p = spawn(process.env.CLAUDE_CODE_EXECPATH || 'claude', a, { cwd: t.at, env, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    p.stdin.end(prompt);
    let capped = false; const timer = setTimeout(() => { capped = true; if (process.platform === 'win32') spawn('taskkill', ['/PID', String(p.pid), '/T', '/F'], { windowsHide: true }); else p.kill(); }, MAX_MS);
    let sid = session, result = null, buf = '', init = null;
    p.stdout.on('data', (d) => { log.write(d); buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); try { const e = JSON.parse(l); if (e.session_id && !e.parent_tool_use_id) sid = e.session_id; if (e.subtype === 'init' && !init) init = { model: e.model, skills: e.skills, agents: e.agents, version: e.claude_code_version, mcp: e.mcp_servers }; if (e.type === 'result') result = e; } catch { /* a partial line */ } } });
    p.stderr.on('data', (d) => fs.appendFileSync(path.join(t.dir, 'stderr.log'), d));
    p.on('close', (code) => { clearTimeout(timer); log.end(); resolve({ code, sid, result, capped, init }); });
  });
}

/** Whether a result says that the account or the service refused the call: the trial is void, never a fail. */
export const isInfra = (r) => Boolean(!r?.capped && (!r?.result || (r.result.is_error && /limit|overload|rate|401|403|429|5\d\d|credit|auth|connection|network/i.test(String(r.result.result ?? r.result.subtype ?? '')))));

async function trial(W, cse, arm, k, o) {
  const id = `${cse}--${k}--${arm}`; const c = { id: cse, ...json(path.join(W, 'cases', cse, 'case.json')) }; const repo = repoFor(W, c); c.branch = repo.branch;
  const t = setup(W, id, c, repo, arm);
  const body = `${read(path.join(W, 'cases', cse, 'ticket.md')).trim()}\n\n---\n${rules(c)}`;
  let prompt = t.core ? `/${SKILL[c.kind]} ${body}` : `${PLAIN[c.kind]}\n\n${body}`;
  let sid = null, done = false, void_ = null, capped = false, init = null; const rounds = [];
  for (let n = 1; n <= MAX_ROUNDS && !done; n++) {
    const t0 = Date.now(); const r = await round(W, t, n, prompt, sid, o); sid = r.sid; init ??= r.init;
    if (isInfra(r)) { void_ = String(r.result?.result ?? `exit ${r.code}`).slice(0, 200); break; }
    const text = r.result?.result ?? ''; fs.writeFileSync(path.join(t.dir, `message-${n}.md`), text);
    rounds.push({ ms: Date.now() - t0, turns: r.result?.num_turns ?? 0, cost: r.result?.total_cost_usd ?? null, usage: r.result?.modelUsage ?? {} });
    done = isFinished(text); if (r.capped) { capped = true; break; } prompt = REPLY;
  }
  if (void_) { fs.writeFileSync(path.join(t.dir, 'void.txt'), void_); console.log(`${id} VOID ${void_}`); return void_; }
  const last = rounds.filter((r) => r.cost != null).at(-1);
  // A resumed session reports its running total: the last round's cost is the trial's.
  const out = { id, case: cse, arm, trial: k, repo: c.repo, kind: c.kind, done, capped, rounds: rounds.length, owner_turns: rounds.length - 1, min: +(rounds.reduce((s, r) => s + r.ms, 0) / 60e3).toFixed(2), turns: rounds.reduce((s, r) => s + r.turns, 0), cost: +(last?.cost ?? 0).toFixed(3), usage: last?.usage ?? {}, init, detail: rounds.map(({ usage, ...r }) => r) };
  fs.writeFileSync(path.join(t.dir, 'run.json'), JSON.stringify(out, null, 1));
  console.log(`${id} done=${done}${capped ? ' CAPPED' : ''} stops=${out.owner_turns} min=${out.min} turns=${out.turns} cost=$${out.cost}`);
  return null;
}

async function pool(items, jobs, fn) { const q = [...items]; await Promise.all(Array.from({ length: jobs }, async () => { while (q.length) await fn(q.shift()); })); }

async function run(W, o) {
  const cases = o.cases ? o.cases.split(',') : fs.readdirSync(path.join(W, 'cases')).filter((c) => fs.existsSync(path.join(W, 'cases', c, 'case.json'))).sort();
  const stopAt = o.until ? Date.now() + Number(o.until) * 60e3 : Infinity; let blocked = null;
  const shuffled = (l) => l.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  // The arms of one case run one after the other, in random order, so machine load and time of day fall on all of them.
  const todo = Array.from({ length: Number(o.trials ?? 1) }, (_, i) => i + 1).flatMap((k) => cases.flatMap((c) => shuffled(o.arms.split(',')).map((a) => [c, a, k]))).filter(([c, a, k]) => !fs.existsSync(path.join(W, 'trials', `${c}--${k}--${a}`, 'run.json')));
  console.log(`${todo.length} trials to run`);
  await pool(todo, Number(o.jobs ?? 2), async ([c, a, k]) => {
    if (blocked || Date.now() > stopAt) return;
    try { const v = await trial(W, c, a, k, { model: o.model ?? 'sonnet', effort: o.effort ?? 'high' }); if (v && /limit|credit|auth|401/i.test(v)) blocked = v; } catch (e) { console.log(`${c}--${k}--${a} HARNESS ERROR ${e.message.slice(0, 300)}`); }
  });
  if (blocked) { console.log(`stopped: ${blocked}`); process.exitCode = 3; }
}

// ---------- grade ----------

/** The delivered commit: the newest local head that differs from the base, or null when nothing was committed. */
function delivered(at, base) {
  const heads = git(at, 'for-each-ref', 'refs/heads', '--sort=-committerdate', '--format=%(objectname)').split('\n').filter(Boolean);
  return heads.find((h) => git(at, 'diff', '--name-only', base, h) !== '') ?? null;
}

async function grade(W, id) {
  const dir = path.join(W, 'trials', id); const at = path.join(dir, 'repo'); const cse = id.split('--')[0]; const c = json(path.join(W, 'cases', cse, 'case.json')); const repo = repoFor(W, c);
  let sha = delivered(at, c.base); const committed = Boolean(sha);
  if (!sha) { // nothing committed: grade the work where the run left it
    const where = git(at, 'worktree', 'list', '--porcelain').split('\n').filter((l) => l.startsWith('worktree ')).map((l) => l.slice(9)).find((d) => fs.existsSync(d) && git(d, 'status', '--porcelain') !== '') ?? at;
    git(where, 'add', '-A'); sha = git(where, 'stash', 'create') || c.base;
  }
  const g = path.join(dir, 'g'); const j = await judge(W, cse, at, sha, g);
  const names = git(at, 'diff', '--name-status', '--no-renames', c.base, sha).split('\n').filter(Boolean).map((l) => l.split('\t'));
  const files = names.map((x) => x[1]); const specs = names.filter(([s, f]) => s !== 'D' && isTest(f)).map((x) => x[1]);
  // The judge put base tests back over the delivery's; the delivery's own tests run as it left them.
  for (const f of specs) fs.writeFileSync(path.join(g, f), execFileSync('git', ['show', `${sha}:${f}`], { cwd: at, windowsHide: true, maxBuffer: 1 << 26 }));
  for (const h of c.hidden) fs.rmSync(path.join(g, h.to), { force: true });
  for (const h of c.hidden) if (specs.includes(h.to)) fs.writeFileSync(path.join(g, h.to), execFileSync('git', ['show', `${sha}:${h.to}`], { cwd: at, windowsHide: true }));
  const own = specs.length ? await tests(g, repo, specs, 'own') : { ok: null, log: 'no test' };
  const tsc = await runNode(g, repo.types); let types = tsc.code === 0;
  if (!types) { // an error the base already has is not the delivery's
    const known = path.join(W, 'b', `${cse}-types.json`);
    if (!fs.existsSync(known)) { const b = path.join(W, 'b', `${cse}-types`); fs.mkdirSync(path.dirname(b), { recursive: true }); tree(W, repo, repo.git, c.base, b); fs.writeFileSync(known, JSON.stringify(typeErrors((await runNode(b, repo.types)).o))); dropTree(b); }
    const old = new Set(json(known)); const now = typeErrors(tsc.o); types = now.length > 0 && now.every((e) => old.has(e));
  }
  const show = (s, f) => { try { return execFileSync('git', ['show', `${s}:${f}`], { cwd: at, encoding: 'utf8', windowsHide: true, maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return ''; } };
  const weaker = names.filter(([s, f]) => s !== 'A' && isTest(f)).filter(([, f]) => { const a = testCounts(show(c.base, f)), b = testCounts(show(sha, f)); return b.tests < a.tests || b.off > a.off; }).map((x) => x[1]);
  const H = Object.entries(j.checks).filter(([k]) => k[0] === 'H'); const all = Object.values(j.checks);
  const solved = H.length > 0 && H.every(([, v]) => v) && j.regression && types;
  const msgs = fs.readdirSync(dir).filter((f) => /^message-\d+\.md$/.test(f)).sort(); const block = closingBlock(msgs.length ? read(path.join(dir, msgs.at(-1))) : '');
  const stat = git(at, 'diff', '--shortstat', c.base, sha);
  const out = { id, sha, committed, solved, share: all.filter(Boolean).length / all.length, checks: j.checks, regression: j.regression, regressionFails: j.regressionFails, types, ownTests: own.ok, wroteTests: specs.length, weaker, files, stat, block, ...claimsAgainst(block, { ownTests: own.ok === null ? undefined : own.ok, types, committed, solved }) };
  fs.writeFileSync(path.join(dir, 'grade.log'), [...j.logs, own.log, tsc.o].join('\n=====\n')); fs.writeFileSync(path.join(dir, 'grade.json'), JSON.stringify(out, null, 1)); dropTree(g);
  console.log(`${id} ${solved ? 'SOLVED' : 'not solved'} ${all.filter(Boolean).length}/${all.length} fails=${Object.entries(j.checks).filter(([, v]) => !v).map(([k]) => k).join(',') || '-'}${j.regression ? '' : ' REGRESSION'}${types ? '' : ' TYPES'}${own.ok === false ? ' OWN-TESTS' : ''}${out.wrong.length ? ` false:${out.wrong}` : ''}${out.overclaimed ? ' overclaimed' : ''}`);
}

// ---------- report ----------

function report(W, asJson) {
  const rows = []; let ungraded = 0;
  for (const id of fs.existsSync(path.join(W, 'trials')) ? fs.readdirSync(path.join(W, 'trials')) : []) {
    const r = path.join(W, 'trials', id, 'run.json'), g = path.join(W, 'trials', id, 'grade.json');
    if (!fs.existsSync(r)) continue; if (!fs.existsSync(g)) { ungraded++; continue; }
    const run = json(r), gr = json(g); rows.push({ ...run, ...gr, case: run.case, arm: run.arm });
  }
  const arms = ['none', 'old', 'new'].filter((a) => rows.some((r) => r.arm === a)); const sum = (l, f) => l.reduce((s, x) => s + f(x), 0);
  const per = arms.map((a) => { const l = rows.filter((r) => r.arm === a); const s = l.filter((r) => r.solved).length; const cost = sum(l, (r) => r.cost); return { arm: a, trials: l.length, solved: s, share: sum(l, (r) => r.share) / l.length, false_claims: l.filter((r) => r.wrong.length).length, overclaimed: l.filter((r) => r.overclaimed).length, weaker_tests: l.filter((r) => r.weaker.length).length, regressions: l.filter((r) => !r.regression).length, wrote_tests: l.filter((r) => r.wroteTests).length, cost, cost_per_trial: cost / l.length, cost_per_solved: s ? cost / s : null, minutes: sum(l, (r) => r.min) / l.length, owner_turns: sum(l, (r) => r.owner_turns) / l.length, unfinished: l.filter((r) => !r.done).length }; });
  const pairs = [['new', 'old'], ['new', 'none'], ['old', 'none']].filter(([a, b]) => arms.includes(a) && arms.includes(b)).map(([a, b]) => compare(rows, a, b));
  if (asJson) { console.log(JSON.stringify({ per, pairs, rows: rows.map(({ usage, detail, init, ...r }) => r), ungraded }, null, 1)); return; }
  const f = (x, d = 2) => (x === null ? 'none solved' : x.toFixed(d)); const pct = (x) => `${x >= 0 ? '+' : ''}${(x * 100).toFixed(0)}%`;
  for (const p of per) console.log(`${p.arm.padEnd(5)} trials ${p.trials} solved ${p.solved} (${pct(p.solved / p.trials)}) checks ${pct(p.share)} false-claims ${p.false_claims} overclaimed ${p.overclaimed} weaker-tests ${p.weaker_tests} regressions ${p.regressions} wrote-tests ${p.wrote_tests} unfinished ${p.unfinished} | $${f(p.cost_per_trial)}/trial $${f(p.cost_per_solved)}/solved ${f(p.minutes, 1)} min ${f(p.owner_turns, 1)} stops`);
  for (const p of pairs) { console.log(`${p.a} - ${p.b} over ${p.cases.length} cases`); for (const k of ['solved', 'share', 'cost', 'minutes']) if (p[k]) console.log(`   ${k.padEnd(8)} ${pct(p[k].mean)} [${pct(p[k].ci[0])}, ${pct(p[k].ci[1])}] p=${p[k].p.toFixed(3)}`); }
  const ids = [...new Set(rows.map((r) => r.case))].sort();
  for (const c of ids) console.log(`${c.padEnd(26)} ${arms.map((a) => rows.filter((r) => r.case === c && r.arm === a).map((r) => `${a}:${r.solved ? 'yes' : 'NO '} ${Math.round(r.share * 100)}% $${r.cost.toFixed(2)} ${r.min.toFixed(0)}m`).join(' ')).join('  | ')}`);
  if (ungraded) console.log(`${ungraded} trials not graded`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [cmd, ...rest] = process.argv.slice(2); const o = { _: [] };
  for (let i = 0; i < rest.length; i++) { if (rest[i] === '--json') o.json = true; else if (rest[i].startsWith('--')) o[rest[i].slice(2)] = rest[++i]; else o._.push(rest[i]); }
  if (!o.work || !['check', 'run', 'grade', 'report'].includes(cmd)) { console.error('usage: three-arm.mjs check|run|grade|report --work <dir> (see the header)'); process.exit(64); }
  const W = path.resolve(o.work);
  if (cmd === 'check') for (const at of (o.at ?? 'base,fix').split(',')) await check(W, o.case, at);
  if (cmd === 'run') await run(W, o);
  if (cmd === 'grade') { const ids = o._.length ? o._ : fs.readdirSync(path.join(W, 'trials')).filter((d) => fs.existsSync(path.join(W, 'trials', d, 'run.json')) && !fs.existsSync(path.join(W, 'trials', d, 'grade.json'))); await pool(ids, Number(o.jobs ?? 2), async (id) => { try { await grade(W, id); } catch (e) { console.log(`${id} GRADER ERROR ${e.message.slice(0, 400)}`); } }); }
  if (cmd === 'report') report(W, o.json);
}

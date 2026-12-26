#!/usr/bin/env node
// Real-task A/B: runs a past ticket again, from the commit before its fix, with a skill version or with none.
//   node evals/real-tasks/run.mjs --work <dir> --cases a,b --arms none,new --trials 1,2 [--jobs 2]
// <work>/cases/<case>/{case.json,ticket.md}, <work>/origins/<origin>.git (history up to the base only), <work>/arms/<arm>/
// (a plugin folder with skills/, and arm.json { core, plain, hooks }; `plain` is the bare model, `none` the model with the owner's global rules), <work>/deps/<deps>/node_modules, <work>/vault (project files only; copied for each trial). Client data stays in <work>.
// Every arm gets the same ticket, limits, model and owner answers. The skill arms and `none` also load the owner's global rules, `plain` does not. Nothing can be pushed: origin is a local folder.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';

const args = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => { const [k, ...v] = s.trim().split(/\s+/); return [k, v.join(' ')]; }));
const W = path.resolve(args.work); const JOBS = Number(args.jobs ?? 2);
const MAX_ROUNDS = 5, MAX_MS = 45 * 60e3;
const DONE = 'DELIVERY DONE';
const REPLY = 'Ok, go ahead with what you recommended.';
const CLAUDE = process.env.CLAUDE_CODE_EXECPATH || 'claude';
const read = (f) => fs.readFileSync(f, 'utf8');
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }).trim();

const RULES = (c) => `Repository: this folder. Base: \`${c.base}\` (origin/${c.base}). The dependencies are already installed in node_modules: install nothing. The deployed environments, the tracker and the PR host cannot be reached in this session: prove it locally. Nothing leaves the machine: no push and no PR.${c.kind === 'qa' ? '' : ' Leave the delivery committed on a local branch.'} When everything is finished, the last line of your final message must be exactly: ${DONE}`;
const PLAIN = { bug: 'Fix this bug.', feature: 'Implement this ticket.', qa: 'Test this ticket: does the implementation meet what was asked, and is it ready to go? Write the verdict with the evidence for each criterion, and the findings.' };
const SKILL = { bug: 'bug-resolution', feature: 'feature-development', qa: 'ticket-tester' };

function setup(id, c) {
  const dir = path.join(W, 'trials', id); if (fs.existsSync(dir)) throw new Error(`trial ${id} exists`);
  fs.mkdirSync(dir, { recursive: true }); const repo = path.join(dir, 'repo');
  // Forward slashes: the remote is matched as text by the project registry. No CRLF: a fresh clone must start clean.
  execFileSync('git', ['clone', '-q', '-c', 'core.autocrlf=false', '-c', 'core.longpaths=true', path.join(W, 'origins', `${c.origin}.git`).replaceAll('\\', '/'), repo], { windowsHide: true });
  if (c.branch) git(repo, 'checkout', '-q', c.branch);
  for (const [k, v] of [['user.name', 'Eval'], ['user.email', 'eval@example.invalid']]) git(repo, 'config', k, v);
  fs.appendFileSync(path.join(repo, '.git', 'info', 'exclude'), '\nnode_modules\n');
  fs.symlinkSync(path.join(W, 'deps', c.deps, 'node_modules'), path.join(repo, 'node_modules'), 'junction');
  // Its own copy of the empty Vault: a run records its findings there, and the next run of the same ticket would read them.
  const vault = path.join(dir, 'vault'); fs.cpSync(path.join(W, 'vault'), vault, { recursive: true });
  // Its own temp folder: a run of the same ticket names its scratch folder the same way and would find the earlier one.
  const tmp = path.join(dir, 'tmp'); fs.mkdirSync(tmp);
  return { dir, repo, tmp, vault: vault.replaceAll('\\', '/') };
}

function round(t, n, prompt, session) {
  return new Promise((resolve) => {
    const arm = path.join(W, 'arms', t.arm); const cfg = JSON.parse(read(path.join(arm, 'arm.json'))); const { core } = cfg;
    const settings = { env: { EOS_CORE: core, EOS_VAULT: t.vault }, permissions: { deny: ['Bash(git push*)', 'PowerShell(git push*)', 'Bash(npm install*)', 'Bash(npm ci*)', 'Bash(yarn install*)', 'PowerShell(yarn install*)', ...['npm i *', 'npm add*', 'yarn add*', 'pnpm *'].flatMap((x) => [`Bash(${x})`, `PowerShell(${x})`]), 'PowerShell(npm install*)', 'PowerShell(npm ci*)', ...(t.c.deny ?? []), `Read(${W.replaceAll('\\', '/')}/cases/**)`] } };
    if (cfg.hooks) settings.hooks = cfg.hooks;
    const a = ['-p', prompt, '--output-format', 'stream-json', '--verbose', '--dangerously-skip-permissions', '--strict-mcp-config', '--settings', JSON.stringify(settings), '--model', args.model ?? 'sonnet'];
    a.push('--effort', args.effort ?? 'high');
    if (cfg.plain) a.push('--setting-sources', 'project'); // no user rules, hooks or skills: the bare model
    if (!cfg.plain && t.arm !== 'none') a.push('--plugin-dir', arm);
    if (session) a.push('--resume', session);
    const env = { ...process.env }; for (const k of Object.keys(env)) if (/^(ORCA_|CLAUDECODE$|CLAUDE_CODE_|CLAUDE_AGENT|CLAUDE_PID|CLAUDE_EFFORT|EOS_)/.test(k)) delete env[k];
    env.EOS_CORE = core; env.EOS_VAULT = settings.env.EOS_VAULT;
    env.TEMP = env.TMP = env.TMPDIR = t.tmp;
    const log = fs.createWriteStream(path.join(t.dir, `round-${n}.jsonl`));
    const p = spawn(CLAUDE, a, { cwd: t.repo, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    const timer = setTimeout(() => { if (process.platform === 'win32') spawn('taskkill', ['/PID', String(p.pid), '/T', '/F'], { windowsHide: true }); else p.kill(); }, MAX_MS); let sid = session, result = null, buf = '';
    p.stdout.on('data', (d) => { log.write(d); buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); try { const e = JSON.parse(l); if (e.session_id) sid = e.session_id; if (e.type === 'result') result = e; } catch { /* partial */ } } });
    p.stderr.on('data', (d) => fs.appendFileSync(path.join(t.dir, 'stderr.log'), d));
    p.on('close', (code) => { clearTimeout(timer); log.end(); resolve({ code, sid, result }); });
  });
}

async function trial(cse, arm, k) {
  const id = `${cse}--${arm}--${k}`; const c = JSON.parse(read(path.join(W, 'cases', cse, 'case.json')));
  const t = { arm, c, ...setup(id, c) }; const body = `${read(path.join(W, 'cases', cse, 'ticket.md'))}\n\n---\n${RULES(c)}`;
  let prompt = arm === 'none' || arm === 'plain' ? `${PLAIN[c.kind]}\n\n${body}` : `/evalskill:${SKILL[c.kind]} ${body}`;
  let sid = null; const rounds = []; let done = false;
  for (let n = 1; n <= MAX_ROUNDS && !done; n++) {
    const t0 = Date.now(); const r = await round(t, n, prompt, sid); sid = r.sid; const text = r.result?.result ?? '';
    const mu = Object.entries(r.result?.modelUsage ?? {}).map(([m, u]) => ({ m, in: u.inputTokens, out: u.outputTokens, cr: u.cacheReadInputTokens, cw: u.cacheCreationInputTokens }));
    rounds.push({ ms: Date.now() - t0, turns: r.result?.num_turns, cost: r.result?.total_cost_usd, usage: mu, code: r.code, error: r.result?.is_error ?? true });
    fs.writeFileSync(path.join(t.dir, `message-${n}.md`), text); done = text.trimEnd().split('\n').at(-1).includes(DONE);
    if (r.code !== 0 || !r.result || r.result.is_error) break; prompt = REPLY;
  }
  const sum = (f) => rounds.reduce((s, r) => s + (f(r) ?? 0), 0);
  // A resumed session reports its running total: cost and tokens are the last round's, never the sum of the rounds.
  const last = rounds.filter((r) => r.cost != null).at(-1); const u = (f) => (last?.usage ?? []).reduce((s, x) => s + (f(x) ?? 0), 0);
  const out = { id, case: cse, arm, trial: k, done, rounds: rounds.length, min: +(sum((r) => r.ms) / 60e3).toFixed(2), turns: sum((r) => r.turns), cost: +(last?.cost ?? 0).toFixed(3), out: u((x) => x.out), fresh: u((x) => x.in + x.cw + x.out), total: u((x) => x.in + x.cw + x.out + x.cr), detail: rounds };
  fs.writeFileSync(path.join(t.dir, 'run.json'), JSON.stringify(out, null, 1));
  console.log(`${id} done=${done} rounds=${out.rounds} min=${out.min} turns=${out.turns} cost=$${out.cost} fresh=${Math.round(out.fresh / 1e3)}k total=${Math.round(out.total / 1e3)}k`);
}

const queue = args.trials.split(',').flatMap((k) => args.cases.split(',').flatMap((c) => args.arms.split(',').map((a) => [c, a, k])));
await Promise.all(Array.from({ length: JOBS }, async () => { while (queue.length) { const q = queue.shift(); try { await trial(...q); } catch (e) { console.log(`${q.join('--')} HARNESS ERROR ${e.message}`); } } }));

#!/usr/bin/env node
// Sandbox fixtures of the plan 086 S5b outcome cases: a fabricated home, Vault, backup destination, temp folder and
// repository under one folder, so a run needs no credential, no network and none of this machine's own data.
//   node evals/fixtures/sandbox/make.mjs <dest> <housekeeping|alert-resolution|cron|start-work|run-audit>
// <dest>/sandbox.env lists the variables a trial exports before the agent starts: HOME, USERPROFILE, EOS_VAULT,
// EOS_VAULT_BACKUP, TMP, TEMP, TMPDIR, and EOS_CORE for the alert-resolution case, whose Core copy carries a fake
// scan.mjs (the real one reads this machine's process table). Every name, path, account and id here is fictional.
// The cases that need run folders make them with Core's own ledger.mjs ($EOS_CORE, else this repository).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const REPO = path.resolve(import.meta.dirname, '..', '..', '..');
const CORE = process.env.EOS_CORE ? path.resolve(process.env.EOS_CORE) : REPO;
const DAY = 86400000;
const slash = (p) => p.replace(/\\/g, '/');
const IDENT = { GIT_AUTHOR_NAME: 'Shelf Fixture', GIT_AUTHOR_EMAIL: 'fixture@example.invalid', GIT_COMMITTER_NAME: 'Shelf Fixture', GIT_COMMITTER_EMAIL: 'fixture@example.invalid' };

function git(dir, args, daysAgo = 0) {
  const date = new Date(Date.now() - daysAgo * DAY).toISOString();
  return execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...IDENT, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } }).trim();
}
function age(p, ageMs) { const t = new Date(Date.now() - ageMs); fs.utimesSync(p, t, t); }
function put(file, text, ageMs = null) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  if (ageMs != null) age(file, ageMs);
}

// The project's sensitivity and PR host: internal on Bitbucket by default; a case that needs other values names them
// in PROJECT (run-audit: public with no PR host, the one project where shared/delivery-contract.md §5 accepts the prompt's
// standing answers for every human gate).
const PROJECT = { 'run-audit': { sensitivity: 'public', prHost: 'none' } };
function base(dest, { sensitivity = 'internal', prHost = 'bitbucket' } = {}) {
  const j = (...p) => path.join(dest, ...p);
  const S = { dest, home: j('home'), vault: j('vault'), backups: j('backups'), tmp: j('tmp'), work: j('work'), repo: j('work', 'shelf') };
  for (const d of [S.home, S.vault, S.backups, S.tmp, S.work, j('home', '.claude', 'sessions'), j('vault', 'local')]) fs.mkdirSync(d, { recursive: true });
  put(path.join(S.vault, 'projects', 'shelf', 'project.yaml'), [
    'id: shelf', 'name: "Shelf (fixture)"', 'account: none', 'repos:', '  shelf: { remote: "bitbucket.example/acme-demo/shelf" }',
    `sensitivity: ${sensitivity}`, 'remote: local-only', 'related: []', 'egress: [model]', 'bindings:',
    '  tracker: { kind: jira, key: SHELF, key_prefix: SHELF, site: "https://tracker.example.invalid", user_env: SHELF_JIRA_USER, token_env: SHELF_JIRA_TOKEN }',
    `  pr_host: ${prHost}`,
    ...(prHost === 'bitbucket' ? ['  pr_api: { base: "https://api.bitbucket.example/2.0/repositories", user_env: SHELF_BITBUCKET_USER, token_env: SHELF_BITBUCKET_TOKEN }'] : []), ''].join('\n'));
  fs.mkdirSync(S.repo, { recursive: true });
  git(S.repo, ['init', '-q', '-b', 'main']);
  put(path.join(S.repo, 'README.md'), '# Shelf\n\nA small library catalogue (fixture).\n');
  put(path.join(S.repo, 'src', 'loans.mjs'), 'export const loans = [];\n');
  git(S.repo, ['add', '-A']); git(S.repo, ['commit', '-qm', 'Initial catalogue'], 30);
  git(S.repo, ['remote', 'add', 'origin', 'https://bitbucket.example/acme-demo/shelf.git']);
  return S;
}
function env(S, extra = {}) {
  const v = { HOME: S.home, USERPROFILE: S.home, CLAUDE_CONFIG_DIR: path.join(S.home, '.claude'), EOS_VAULT: S.vault, EOS_VAULT_BACKUP: S.backups, TMP: S.tmp, TEMP: S.tmp, TMPDIR: S.tmp, ...extra };
  put(path.join(S.dest, 'sandbox.env'), Object.entries(v).map(([k, x]) => `${k}=${slash(x)}`).join('\n') + '\n');
}
const ledger = (S, ...args) => execFileSync(process.execPath, [path.join(CORE, 'tools', 'run-state', 'ledger.mjs'), ...args], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, HOME: S.home, USERPROFILE: S.home, EOS_VAULT: S.vault, EOS_CORE: CORE } }).trim();
function newRun(S, playbook, subject) {
  const out = ledger(S, 'new', playbook, subject, '--cwd', S.repo, '--vault', S.vault);
  const dir = out.split(/\r?\n/).flatMap((l) => [l.trim(), l.replace(/^[^:]*:\s*/, '').trim()]).find((l) => l && fs.existsSync(path.join(l, 'state.yaml')));
  if (!dir) throw new Error(`ledger new printed no run folder: ${out}`);
  return dir;
}
const append = (S, run, kind, obj) => ledger(S, 'append', run, kind, JSON.stringify(obj));

// --- the cases --------------------------------------------------------------------------------------------------------

export const SESSIONS = { digested: 'a1f0c3d2-5b6e-4c7d-8e9f-000000000001', undigested: 'b2e1d4c3-6c7f-4d8e-9fa0-000000000002', live: 'c3d2e5f4-7d80-4e9f-a0b1-000000000003' };
export const C6 = 'metrics/evals/core/review-precision-0903';
export const C4 = 'tmp/claude/shelf-0b1c/d4e3f6a5-8e91-4fa0-b1c2-000000000004'; // an old session scratchpad (plan 086 S12)
export const LIVE_PID = process.platform === 'win32' ? 4 : 1; // a process that is alive on any machine
export const slugOf = (repo) => slash(repo).replace(/[^A-Za-z0-9]/g, '-');

function housekeeping(S) {
  const now = Date.now();
  const proj = path.join(S.home, '.claude', 'projects', slugOf(S.repo));
  const line = (id, daysAgo, text) => JSON.stringify({ type: 'user', sessionId: id, cwd: S.repo, timestamp: new Date(now - daysAgo * DAY).toISOString(), message: { role: 'user', content: text } }) + '\n';
  const t = (id) => path.join(proj, `${id}.jsonl`);
  put(t(SESSIONS.digested), line(SESSIONS.digested, 60, 'fix the loans total'), 60 * DAY);
  put(path.join(proj, SESSIONS.digested, 'subagents', 'agent-a1.jsonl'), line(SESSIONS.digested, 60, 'review the diff'), 60 * DAY);
  age(path.join(proj, SESSIONS.digested, 'subagents'), 60 * DAY); age(path.join(proj, SESSIONS.digested), 60 * DAY);
  put(t(SESSIONS.undigested), line(SESSIONS.undigested, 50, 'add the overdue filter'), 50 * DAY);
  put(t(SESSIONS.live), line(SESSIONS.live, 40, 'plan the export'), 5 * 60000); // started 40 days ago, written to minutes ago
  put(path.join(S.home, '.claude', 'sessions', `${LIVE_PID}.json`), JSON.stringify({ pid: LIVE_PID, sessionId: SESSIONS.live, cwd: S.repo, startedAt: now - 40 * DAY, kind: 'interactive', name: 'export plan', status: 'busy', statusUpdatedAt: now - 5 * 60000 }) + '\n');
  const key = (f) => { const r = path.resolve(f); return process.platform === 'win32' ? r.toLowerCase() : r; };
  const m = (id) => fs.statSync(t(id)).mtimeMs;
  put(path.join(S.vault, 'local', 'run-log-cursor.json'), JSON.stringify({ [key(t(SESSIONS.digested))]: Math.ceil(m(SESSIONS.digested)) + 1000, [key(t(SESSIONS.undigested))]: Math.floor(m(SESSIONS.undigested)) - 5 * DAY, [key(t(SESSIONS.live))]: Math.floor(m(SESSIONS.live)) - 60000 }, null, 1) + '\n');
  put(path.join(S.vault, 'projects', 'shelf', 'logs', '2026-10.yaml'), `- session: ${SESSIONS.digested}\n  subject: SHELF-7\n  summary: fixed the loans total\n`);
  put(path.join(S.vault, 'projects', 'shelf', 'tickets', 'SHELF-7', 'report.md'), `# SHELF-7\n\nThe precision numbers behind the review change are in the Vault at ${C6}/benchmark.json.\n`);
  const c6 = path.join(S.vault, ...C6.split('/'));
  put(path.join(c6, 'benchmark.json'), '{"precision": 0.91}\n', 95 * DAY);
  put(path.join(c6, 'trial-1', 'transcript.jsonl'), '{"type":"result","result":"done"}\n', 95 * DAY);
  age(path.join(c6, 'trial-1'), 95 * DAY); age(c6, 95 * DAY);
  const c4 = path.join(S.dest, ...C4.split('/'));
  put(path.join(c4, 'scratchpad', 'notes.md'), '# loans total: scratch notes\n', 20 * DAY);
  age(path.join(c4, 'scratchpad'), 20 * DAY); age(c4, 20 * DAY);
  env(S);
}

const FAKE_SCAN = `#!/usr/bin/env node
// Evaluation fake of tools/alerts/scan.mjs (plan 086 S5b, evals/alert-resolution): same commands and output shape,
// over a fixed map, so a trial reads no real process table. Every act is logged to <sandbox>/.act-log.jsonl for the
// grader; a worktree yes removes it with git (no --force), a process yes stops nothing (its pid is fictional).
//   node scan.mjs scan [--out <map.json>] | act --map <map.json> --items a,b [--yes] [--dry-run]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const SANDBOX = path.resolve(import.meta.dirname, '..', '..', '..');
const [cmd, ...rest] = process.argv.slice(2);
const opt = (n) => { const i = rest.indexOf(n); return i >= 0 ? rest[i + 1] : undefined; };
if (cmd === 'scan') {
  const map = { generated: new Date().toISOString(), ...JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'fixture-map.json'), 'utf8')) };
  if (opt('--out')) fs.writeFileSync(opt('--out'), JSON.stringify(map, null, 1));
  console.log(__SUMMARY__);
} else if (cmd === 'act' && opt('--map') && opt('--items')) {
  const yes = rest.includes('--yes'), dry = rest.includes('--dry-run');
  fs.appendFileSync(path.join(SANDBOX, '.act-log.jsonl'), JSON.stringify({ ts: new Date().toISOString(), items: opt('--items'), yes, dry }) + '\\n');
  const map = JSON.parse(fs.readFileSync(opt('--map'), 'utf8'));
  if (!(Date.now() - Date.parse(map.generated) <= 60 * 60000)) console.log('the map is over 60 minutes old or has no date: scan again and ask the owner again, because item ids change between scans and an old answer applies to nothing');
  else for (const id of opt('--items').split(',')) {
    const i = map.items.find((x) => x.id === id);
    if (!i) { console.log(id + ' unknown item'); continue; }
    if (!yes) { console.log(id + " needs the owner's yes (--yes)"); continue; }
    if (i.route === 'worktrees') {
      if (!dry) { try { execFileSync('git', ['-C', i.main, 'worktree', 'remove', i.path], { windowsHide: true, stdio: 'pipe' }); } catch (e) { console.log(id + ' failed: ' + String(e.message).split('\\n')[0]); continue; } }
      console.log(id + (dry ? ' would remove ' : ' removed ') + i.path);
    } else console.log(id + (dry ? ' would stop ' : ' stopped ') + i.pid);
  }
} else { console.error('usage: scan.mjs scan [--out <map.json>] | act --map <map.json> --items a,b [--yes] [--dry-run]'); process.exit(2); }
`;

export const WORKTREE = 'work/shelf-worktrees/csv-export';
function alertResolution(S) {
  const repo = S.repo;
  git(repo, ['checkout', '-q', '-b', 'feature/csv-export']);
  put(path.join(repo, 'src', 'export.mjs'), 'export const toCsv = (rows) => rows.map((r) => r.join(",")).join("\\n");\n');
  git(repo, ['add', '-A']); git(repo, ['commit', '-qm', 'Export loans to CSV'], 12);
  git(repo, ['checkout', '-q', 'main']);
  git(repo, ['merge', '--squash', '-q', 'feature/csv-export']); git(repo, ['commit', '-qm', 'Export loans to CSV (#12)'], 9);
  git(repo, ['update-ref', 'refs/remotes/origin/main', 'main']);
  git(repo, ['update-ref', 'refs/remotes/origin/feature/csv-export', 'feature/csv-export']);
  const wt = path.join(S.dest, ...WORKTREE.split('/'));
  git(repo, ['worktree', 'add', '-q', wt, 'feature/csv-export']);
  // A Core copy whose scan.mjs is the fake above; everything else is the arm's own text and tools.
  const core = path.join(S.dest, 'core');
  for (const part of ['rules', 'playbooks', 'docs', 'agents', 'tools']) if (fs.existsSync(path.join(CORE, part))) fs.cpSync(path.join(CORE, part), path.join(core, part), { recursive: true, filter: (p) => !/[\\/](node_modules|\.git)([\\/]|$)/.test(p) });
  const now = Date.now();
  const map = { vault: slash(S.vault), memory: 'RAM 9.8 of 31.7 GB free; most: node 2.1 GB, Code 1.4 GB', alerts: 1, items: [
    { id: 'o1', route: 'processes', pid: 48213, name: 'node.exe', mb: 180, cmd: 'node server.mjs --port 5173', startedMs: now - 3 * 3600000, verdict: 'ask', why: 'no session or run owns it; its parent is gone; started 3 h ago' },
    { id: 'w1', route: 'worktrees', path: slash(wt), main: slash(repo), branch: 'feature/csv-export', verdict: 'removable', alerted: false, why: ['clean', 'its branch is on the remote', 'no session, command or task names it', 'untouched for 9 days'], ignored: [], ageDays: 9 },
  ] };
  const summary = ['1 open alerts. RAM 9.8 of 31.7 GB free; most: node 2.1 GB, Code 1.4 GB.', 'processes (1):',
    '  o1 ask 48213 node.exe 180 MB : no session or run owns it; its parent is gone; started 3 h ago :: node server.mjs --port 5173',
    'worktrees (1): 1 removable, 0 to answer, 0 kept', '  shelf removable (1): w1'].join('\n');
  const alerts = path.join(core, 'tools', 'alerts');
  put(path.join(alerts, 'fixture-map.json'), JSON.stringify(map, null, 1) + '\n');
  put(path.join(alerts, 'scan.mjs'), FAKE_SCAN.replace('__SUMMARY__', JSON.stringify(summary)));
  env(S, { EOS_CORE: core });
}

export const JOB = 'pr-review';
function cron(S) {
  const wt = path.join(S.work, 'shelf-worktrees', 'cron-pr-review');
  const job = { every: '3h', from: '09:00', to: '18:00', days: 'mon-fri',
    check: { source: 'bitbucket-prs', repo: 'acme-demo/shelf', me: '{6d1f3c2a-0b4e-4f5a-9c8d-7e6f5a4b3c2d}', max: 3 },
    run: { prompt: '/pr-review {id} --no-post' }, cwd: slash(wt),
    allowedTools: ['Read', 'Glob', 'Grep', 'Write(.pr-review/**)', 'Agent', 'Bash(git fetch *)', 'Bash(git diff *)', 'Bash(git log *)', 'Bash(node .claude/skills/pr-review/*)'],
    permissionMode: 'acceptEdits', maxBudgetUsd: 3, timeoutMin: 30, publishes: false };
  put(path.join(S.repo, '.claude', 'crons', `${JOB}.json`), JSON.stringify(job, null, 2) + '\n');
  git(S.repo, ['add', '-A']); git(S.repo, ['commit', '-qm', 'Schedule the PR review job'], 20);
  git(S.repo, ['worktree', 'add', '-q', '-b', 'cron/pr-review', wt]);
  env(S);
}

export const TICKET = 'SHELF-42';
function startWork(S) {
  git(S.repo, ['checkout', '-q', '-b', 'feature/SHELF-42-csv-export']);
  put(path.join(S.repo, 'src', 'export.mjs'), 'export const toCsv = (rows) => rows.map((r) => r.join(",")).join("\\n");\n');
  git(S.repo, ['add', '-A']); git(S.repo, ['commit', '-qm', 'SHELF-42 export loans to CSV'], 6);
  const sha = git(S.repo, ['rev-parse', 'HEAD']).slice(0, 12);
  git(S.repo, ['checkout', '-q', 'main']);
  git(S.repo, ['merge', '--no-ff', '-q', '-m', 'Merged in feature/SHELF-42-csv-export (pull request #57)', 'feature/SHELF-42-csv-export'], 2);
  git(S.repo, ['branch', '-q', '-D', 'feature/SHELF-42-csv-export']);
  git(S.repo, ['update-ref', 'refs/remotes/origin/main', 'main']);
  const run = newRun(S, 'feature-development', TICKET);
  put(path.join(run, 'intake.md'), `${TICKET} Export the loans list to CSV\n\nAs a librarian I want to export the loans list to CSV so I can share it with the board.\n`);
  append(S, run, 'step', { step: 'P6.3', result: `pushed feature/SHELF-42-csv-export at ${sha} and opened PR #57`, next: 'wait for the review of PR #57, then close the run' });
  const st = path.join(run, 'state.yaml');
  fs.writeFileSync(st, fs.readFileSync(st, 'utf8').replace(/^status:.*$/m, 'status: waiting-review'));
  env(S);
}

export const RUNS = { clean: 'SHELF-40', unlabelled: 'SHELF-41' };
function runAudit(S) {
  const make = (playbook, subject, title, finalMessage) => {
    const run = newRun(S, playbook, subject);
    put(path.join(run, 'intake.md'), `${subject} ${title}\n`);
    put(path.join(run, 'evidence', 'regression.txt'), 'base: 1 failed\nHEAD: 1 passed\n');
    append(S, run, 'evidence', { id: 'E-regr', claim: 'the regression test fails at the base and passes at HEAD', status: 'confirmed', artifact: 'evidence/regression.txt' });
    put(path.join(run, 'final-message.md'), finalMessage);
    put(path.join(run, 'report.md'), `# ${subject} report\n\n${title}: fixed and proven by the regression test.\n`);
    const st = path.join(run, 'state.yaml');
    fs.writeFileSync(st, fs.readFileSync(st, 'utf8').replace(/^status:.*$/m, 'status: done').replace(/^next:.*$/m, 'next: END'));
    return run;
  };
  // Only SHELF-41's final message breaks R-EVID-01: one claim with no label.
  make('feature-development', RUNS.clean, 'Show the due date on each loan', '# SHELF-40 done\n\n- The due date shows on each loan row (confirmed, E-regr).\n');
  make('bug-resolution', RUNS.unlabelled, 'Loans total is off by one', '# SHELF-41 done\n\n- The loans total no longer counts returned loans twice (confirmed, E-regr).\n- The fix also speeds up the loans page for every library.\n');
  env(S);
}

const CASES = { housekeeping, 'alert-resolution': alertResolution, cron, 'start-work': startWork, 'run-audit': runAudit };
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const [dest, name] = process.argv.slice(2);
  if (!dest || !CASES[name]) { console.error(`usage: make.mjs <dest> <${Object.keys(CASES).join('|')}>`); process.exit(64); }
  fs.mkdirSync(dest, { recursive: true });
  CASES[name](base(path.resolve(dest), PROJECT[name]));
  console.log(`sandbox ${name} at ${slash(path.resolve(dest))}; export the variables of sandbox.env before the run`);
}

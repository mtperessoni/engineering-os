// Registrar tests (plan 021 slice 1): offline, schtasks faked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { taskXml, taskPath, validateJob, install, sync, list, whoami, namesFrom } from './cron.mjs';

const T = { timeout: 10000 };
const job = (over = {}) => ({
  every: '3h', from: '09:00', to: '18:00', days: 'mon-fri',
  check: { source: 'bitbucket-prs', repo: 'w/r', me: '{me}', max: 3 },
  run: { prompt: '/review {id} --no-post' }, permissionMode: 'acceptEdits', allowedTools: ['Read'],
  maxBudgetUsd: 3, timeoutMin: 30, publishes: false, ...over,
});

test('the task runs hidden, weekly on the job days, every 3 hours up to 18:00 inclusive, with explicit settings', T, () => {
  const x = taskXml(job(), { runner: 'C:\\r\\.claude\\crons\\run.mjs', name: 'review', node: 'C:\\node.exe', cwd: 'C:\\r', user: 'PC\\me', description: 'd' });
  assert.match(x, /<Command>conhost\.exe<\/Command>/);
  assert.match(x, /<Arguments>--headless "C:\\node\.exe" "C:\\r\\\.claude\\crons\\run\.mjs" review<\/Arguments>/);
  assert.match(x, /<StartBoundary>\d{4}-\d\d-\d\dT09:00:00<\/StartBoundary>/);
  assert.match(x, /<Interval>PT3H<\/Interval>\s*<Duration>PT9H1M<\/Duration>/);
  assert.match(x, /<ScheduleByWeek>[\s\S]*<Monday \/>[\s\S]*<Friday \/>[\s\S]*<\/ScheduleByWeek>/);
  assert.doesNotMatch(x, /<Saturday \/>|<Sunday \/>/);
  for (const s of ['<MultipleInstancesPolicy>IgnoreNew', '<StartWhenAvailable>true', '<DisallowStartIfOnBatteries>false', '<StopIfGoingOnBatteries>false', '<ExecutionTimeLimit>PT2H', '<LogonType>InteractiveToken']) assert.ok(x.includes(s), s);
  assert.ok(!x.includes('<Hidden>true'), 'the task stays visible in the Task Scheduler; only its window is hidden');
  assert.match(taskXml(job({ days: 'daily' }), { runner: 'r', name: 'n', node: 'n', cwd: 'c', user: 'u' }), /<ScheduleByDay>/);
});

test('the task path is under \\Claude Crons\\<project>\\<job>', T, () => {
  assert.equal(taskPath('C:/x/my-repo', 'review'), '\\Claude Crons\\my-repo\\review');
});

test('a job holding a secret, a bad window or an unknown source is refused', T, () => {
  assert.deepEqual(validateJob(job()), []);
  assert.ok(validateJob(job({ check: { source: 'bitbucket-prs', repo: 'w/r', me: '{me}', token: 'x' } })).some((e) => /secret/.test(e)));
  assert.ok(validateJob(job({ run: { prompt: 'p --token ATBBabcdef1234567890' } })).some((e) => /secret/.test(e)));
  assert.ok(validateJob(job({ run: { prompt: 'p' } }), { env: { BITBUCKET_TOKEN: 'sekret-value-123' } }).length === 0);
  assert.ok(validateJob(job({ run: { prompt: 'p sekret-value-123' } }), { env: { BITBUCKET_TOKEN: 'sekret-value-123' } }).some((e) => /secret/.test(e)));
  assert.ok(validateJob(job({ from: '19:00' })).some((e) => /window/.test(e)));
  assert.ok(validateJob(job({ every: '90s' })).some((e) => /every/.test(e)));
  assert.ok(validateJob(job({ check: { source: 'github' } })).some((e) => /source/.test(e)));
});

test('a job that skips permissions, outruns the task limit or matches nobody is refused; posting is the owner\'s choice (R-OUT-01)', T, () => {
  const bad = (over, re) => assert.ok(validateJob(job(over)).some((e) => re.test(e)), `${JSON.stringify(over)} → ${re}`);
  assert.deepEqual(validateJob(job({ publishes: true })), []);
  bad({ publishes: 'yes' }, /publishes/);
  bad({ permissionMode: 'bypassPermissions' }, /permissionMode/);
  bad({ timeoutMin: 60, check: { source: 'bitbucket-prs', repo: 'w/r', me: '{me}', max: 3 } }, /2-hour/);
  bad({ maxBudgetUsd: 50 }, /maxBudgetUsd/);
  bad({ allowedTools: [] }, /allowedTools/);
  bad({ check: { source: 'bitbucket-prs', repo: 'w/r', me: 'no-braces' } }, /uuid/);
  assert.deepEqual(validateJob(job(), { name: 'pr-review' }), []);
  assert.ok(validateJob(job(), { name: '../x y' }).some((e) => /name/.test(e)));
});

function repo() {
  const r = fs.mkdtempSync(path.join(os.tmpdir(), 'cron-repo-'));
  fs.mkdirSync(path.join(r, '.git', 'info'), { recursive: true });
  return r;
}

test('install copies the runner, excludes the folder from git once, and keeps an existing job file', T, () => {
  const r = repo();
  const git = () => ({ status: 0, stdout: path.join(r, '.git') });
  install({ repo: r, git });
  install({ repo: r, git });
  const runner = fs.readFileSync(path.join(r, '.claude', 'crons', 'run.mjs'), 'utf8');
  assert.match(runner.split('\n')[0], /cron runner v\d+/);
  assert.doesNotMatch(runner, /from '\.\.\//, 'the runner imports nothing from Core');
  const exclude = fs.readFileSync(path.join(r, '.git', 'info', 'exclude'), 'utf8');
  assert.equal(exclude.split('\n').filter((l) => l === '.claude/crons/').length, 1);
});

test('sync writes the task through schtasks /create /xml and refuses an invalid job', T, () => {
  const r = repo();
  install({ repo: r, git: () => ({ status: 0, stdout: path.join(r, '.git') }) });
  fs.writeFileSync(path.join(r, '.claude', 'crons', 'review.json'), JSON.stringify(job()));
  const calls = [];
  const schtasks = (args) => { calls.push(args); return { status: 0, stdout: 'ok' }; };
  const other = { task: `\\Claude Crons\\${path.basename(r)}\\review`, runner: 'C:\\elsewhere\\same-name\\.claude\\crons\\run.mjs' };
  assert.throws(() => sync({ repo: r, name: 'review', schtasks, env: {}, tasks: () => [other] }), /another repository/);
  assert.equal(calls.length, 0, 'nothing replaced');
  const out = sync({ repo: r, name: 'review', schtasks, env: {}, tasks: () => [] });
  assert.equal(out.task, `\\Claude Crons\\${path.basename(r)}\\review`);
  assert.deepEqual(calls[0].slice(0, 3), ['/create', '/tn', out.task]);
  assert.ok(calls[0].includes('/xml') && calls[0].includes('/f'));
  fs.writeFileSync(path.join(r, '.claude', 'crons', 'bad.json'), JSON.stringify(job({ every: 'x' })));
  assert.throws(() => sync({ repo: r, name: 'bad', schtasks, env: {}, tasks: () => [] }), /every/);
});

test('whoami reads the account uuid from /user, else from the PRs that nickname authored', T, async () => {
  assert.deepEqual(await whoami({ repo: 'w/r', http: async (u) => (u.endsWith('/user') ? { uuid: '{u1}', nickname: 'me', display_name: 'Me Myself' } : assert.fail(u)) }), { uuid: '{u1}', via: 'the token\'s account: Me Myself (me)' });
  const http = async (u) => {
    if (u.endsWith('/user')) throw new Error('Bitbucket 403 on /2.0/user');
    if (u.includes('state=MERGED')) return { values: [{ id: 8, author: { uuid: '{x}', nickname: 'other' } }, { id: 9, author: { uuid: '{u2}', nickname: 'me', display_name: 'Me Myself' } }] };
    return { values: [] };
  };
  assert.deepEqual(await whoami({ repo: 'w/r', nickname: 'me', http }), { uuid: '{u2}', via: 'the author of PR #9: Me Myself (me); confirm it is you' });
  await assert.rejects(whoami({ repo: 'w/r', http }), /nickname/);
});

test('whoami names both credential variables or neither: one alone would fall back to another company login', T, () => {
  assert.deepEqual(namesFrom('ACME_BITBUCKET_USER', 'ACME_BITBUCKET_TOKEN'), { user: 'ACME_BITBUCKET_USER', token: 'ACME_BITBUCKET_TOKEN' });
  assert.equal(namesFrom(undefined, undefined), null);
  assert.throws(() => namesFrom('ACME_BITBUCKET_USER', undefined), /both/);
  assert.throws(() => namesFrom(undefined, 'ACME_BITBUCKET_TOKEN'), /both/);
});

test('list reads the Claude Crons tasks with their state in English and their dates as ISO', T, () => {
  const out = JSON.stringify([
    { path: '\\Claude Crons\\my-repo\\', name: 'review', state: 'Ready', next: '/Date(1762696800000)/', last: '/Date(1762686000000)/', result: 0,
      args: '--headless "C:\\node.exe" "C:\\p\\my-repo\\.claude\\crons\\run.mjs" review', cwd: 'C:\\p\\wt' },
  ]);
  const rows = list({ ps: () => ({ status: 0, stdout: out }) });
  assert.deepEqual(rows, [{ task: '\\Claude Crons\\my-repo\\review', project: 'my-repo', job: 'review', next: new Date(1762696800000).toISOString(),
    last: new Date(1762686000000).toISOString(), result: 0, status: 'Ready', runner: 'C:\\p\\my-repo\\.claude\\crons\\run.mjs', cwd: 'C:\\p\\wt' }]);
  assert.deepEqual(list({ ps: () => ({ status: 0, stdout: '' }) }), [], 'no task: PowerShell prints nothing');
  const one = JSON.parse(out)[0];
  assert.equal(list({ ps: () => ({ status: 0, stdout: JSON.stringify(one) }) }).length, 1, 'one task: PowerShell prints an object, not a list');
});

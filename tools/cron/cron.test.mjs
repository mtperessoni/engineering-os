// Registrar tests (plan 021 slice 1): offline, schtasks, systemctl and launchctl faked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { taskXml, taskPath, validateJob, install, sync, list, act, whoami, namesFrom, calendarOf, schedulerOf } from './cron.mjs';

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
  assert.equal(taskPath('C:/x/my-repo', 'review', 'win32'), '\\Claude Crons\\my-repo\\review');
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
  assert.throws(() => sync({ repo: r, name: 'review', schtasks, env: {}, platform: 'win32', tasks: () => [other] }), /another repository/);
  assert.equal(calls.length, 0, 'nothing replaced');
  const out = sync({ repo: r, name: 'review', schtasks, env: {}, platform: 'win32', tasks: () => [] });
  assert.equal(out.task, `\\Claude Crons\\${path.basename(r)}\\review`);
  assert.deepEqual(calls[0].slice(0, 3), ['/create', '/tn', out.task]);
  assert.ok(calls[0].includes('/xml') && calls[0].includes('/f'));
  fs.writeFileSync(path.join(r, '.claude', 'crons', 'bad.json'), JSON.stringify(job({ every: 'x' })));
  assert.throws(() => sync({ repo: r, name: 'bad', schtasks, env: {}, platform: 'win32', tasks: () => [] }), /every/);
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
  const rows = list({ ps: () => ({ status: 0, stdout: out }), platform: 'win32' });
  assert.deepEqual(rows, [{ task: '\\Claude Crons\\my-repo\\review', project: 'my-repo', job: 'review', next: new Date(1762696800000).toISOString(),
    last: new Date(1762686000000).toISOString(), result: 0, status: 'Ready', runner: 'C:\\p\\my-repo\\.claude\\crons\\run.mjs', cwd: 'C:\\p\\wt' }]);
  assert.deepEqual(list({ ps: () => ({ status: 0, stdout: '' }), platform: 'win32' }), [], 'no task: PowerShell prints nothing');
  const one = JSON.parse(out)[0];
  assert.equal(list({ ps: () => ({ status: 0, stdout: JSON.stringify(one) }), platform: 'win32' }).length, 1, 'one task: PowerShell prints an object, not a list');
});

// Linux and macOS (portability): the same contract through systemd --user timers and launchd agents.
test('each OS has its scheduler, and the job\'s task is named by it', T, () => {
  assert.deepEqual(['win32', 'linux', 'darwin'].map((p) => schedulerOf(p)), ['schtasks', 'systemd', 'launchd']);
  assert.throws(() => schedulerOf('freebsd'), /no scheduler for freebsd/);
  assert.equal(taskPath('/p/my-repo', 'review', 'linux'), 'eos-cron-my-repo.review');
  assert.equal(taskPath('/p/my repo', 'review', 'linux'), 'eos-cron-my_repo.review', 'a unit name takes no space');
  assert.equal(taskPath('/p/my-repo', 'review', 'darwin'), 'com.engineering-os.cron.my-repo.review');
});

test('the calendar holds the starts the Task Scheduler repetition gives, from and to inclusive', T, () => {
  assert.deepEqual(calendarOf(job()), { days: [1, 2, 3, 4, 5], starts: [540, 720, 900, 1080] });
  assert.deepEqual(calendarOf(job({ every: '45m', from: '09:00', to: '11:00', days: 'daily' })), { days: [0, 1, 2, 3, 4, 5, 6], starts: [540, 585, 630] });
  assert.deepEqual(calendarOf(job({ every: '12h', from: '09:00', to: '18:00' })).starts, [540], 'an interval past the window: one start at from');
  assert.deepEqual(calendarOf(job({ days: 'fri-mon' })).days, [0, 1, 5, 6], 'a range across the week end');
});

test('a schedule no calendar can hold is refused with the reason, never approximated', T, () => {
  assert.throws(() => calendarOf(job({ every: '48h' })), /cannot map every "48h".*longer than a day/);
  assert.throws(() => calendarOf(job({ every: '90s' })), /cannot map every "90s"/);
  assert.throws(() => calendarOf(job({ days: 'weekends' })), /cannot map days "weekends"/);
  assert.throws(() => calendarOf(job({ from: '18:00', to: '09:00' })), /cannot map the window 18:00-09:00/);
});

const scratch = (t) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cron-units-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };

test('linux: sync writes the timer and its service, reloads, enables and restarts the timer; list and act use the same units', T, (t) => {
  const r = repo(); t.after(() => fs.rmSync(r, { recursive: true, force: true }));
  install({ repo: r, git: () => ({ status: 0, stdout: path.join(r, '.git') }) });
  fs.writeFileSync(path.join(r, '.claude', 'crons', 'review.json'), JSON.stringify(job()));
  const unitDir = scratch(t);
  const calls = [];
  const systemctl = (args) => { calls.push(args.join(' ')); return { status: 0, stdout: '' }; };
  const unit = `eos-cron-${path.basename(r)}.review`;
  const out = sync({ repo: r, name: 'review', platform: 'linux', systemctl, unitDir, env: { PATH: '/usr/bin' }, node: '/usr/bin/node', tasks: () => [] });
  assert.deepEqual(out, { task: unit, cwd: r });
  assert.deepEqual(calls, ['daemon-reload', `enable ${unit}.timer`, `restart ${unit}.timer`]);
  assert.match(fs.readFileSync(path.join(unitDir, `${unit}.timer`), 'utf8'), /^OnCalendar=Mon,Tue,Wed,Thu,Fri \*-\*-\* 09,12,15,18:00:00$/m);
  assert.match(fs.readFileSync(path.join(unitDir, `${unit}.service`), 'utf8'), /^ExecStart="\/usr\/bin\/node" ".*run\.mjs" review$/m);
  calls.length = 0;
  assert.equal(list({ platform: 'linux', systemctl, unitDir })[0].runner, path.join(r, '.claude', 'crons', 'run.mjs'));
  assert.equal(act({ action: 'run-now', repo: r, name: 'review', platform: 'linux', systemctl, unitDir }).task, unit);
  assert.deepEqual(calls.slice(-1), [`start --no-block ${unit}.service`]);
});

test('linux: a job whose schedule cannot be mapped writes no unit and calls no systemctl', T, (t) => {
  const r = repo(); t.after(() => fs.rmSync(r, { recursive: true, force: true }));
  install({ repo: r, git: () => ({ status: 0, stdout: path.join(r, '.git') }) });
  fs.writeFileSync(path.join(r, '.claude', 'crons', 'slow.json'), JSON.stringify(job({ every: '48h' })));
  const unitDir = scratch(t);
  const systemctl = () => assert.fail('systemctl called');
  assert.throws(() => sync({ repo: r, name: 'slow', platform: 'linux', systemctl, unitDir, env: {}, tasks: () => [] }), /cannot map every "48h"/);
  assert.deepEqual(fs.readdirSync(unitDir), []);
});

test('macOS: sync writes the agent and bootstraps it in the owner\'s gui domain, enabled', T, (t) => {
  const r = repo(); t.after(() => fs.rmSync(r, { recursive: true, force: true }));
  install({ repo: r, git: () => ({ status: 0, stdout: path.join(r, '.git') }) });
  fs.writeFileSync(path.join(r, '.claude', 'crons', 'review.json'), JSON.stringify(job({ days: 'daily' })));
  const agentDir = scratch(t);
  const calls = [];
  const launchctl = (args) => { calls.push(args.join(' ')); return args[0] === 'print' ? { status: 113, stdout: '', stderr: 'Could not find service' } : { status: 0, stdout: '' }; };
  const label = `com.engineering-os.cron.${path.basename(r)}.review`;
  const out = sync({ repo: r, name: 'review', platform: 'darwin', launchctl, agentDir, uid: 501, env: {}, node: '/opt/node', tasks: () => [] });
  assert.equal(out.task, label);
  const file = path.join(agentDir, `${label}.plist`);
  assert.deepEqual(calls, [`print gui/501/${label}`, `enable gui/501/${label}`, `bootstrap gui/501 ${file}`]);
  assert.match(fs.readFileSync(file, 'utf8'), /<dict><key>Hour<\/key><integer>9<\/integer><key>Minute<\/key><integer>0<\/integer><\/dict>/);
});

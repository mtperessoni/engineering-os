// The Linux scheduler of tools/cron (portability): offline, systemctl faked, unit files in a scratch folder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { onCalendar, serviceUnit, timerUnit, unitName, sync, list, act } from './systemd.mjs';

const T = { timeout: 10000 };
const WEEK = [1, 2, 3, 4, 5];
const scratch = (t) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-systemd-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
const fake = (answers = {}) => {
  const calls = [];
  const systemctl = (args) => { calls.push(args.join(' ')); return answers[args[0]] ?? { status: 0, stdout: '', stderr: '' }; };
  return { calls, systemctl };
};

test('OnCalendar: one line per minute of the hour the starts fall on, the weekdays named unless every day', T, () => {
  assert.deepEqual(onCalendar({ days: WEEK, starts: [540, 720, 900, 1080] }), ['Mon,Tue,Wed,Thu,Fri *-*-* 09,12,15,18:00:00']);
  assert.deepEqual(onCalendar({ days: [0, 1, 2, 3, 4, 5, 6], starts: [540, 570, 600] }), ['*-*-* 09,10:00:00', '*-*-* 09:30:00']);
  assert.deepEqual(onCalendar({ days: [0, 6], starts: [545, 590, 635, 680] }), ['Sun,Sat *-*-* 09:05:00', 'Sun,Sat *-*-* 11:20:00', 'Sun,Sat *-*-* 10:35:00', 'Sun,Sat *-*-* 09:50:00'], 'every 45m from 09:05');
});

test('the service runs the runner once with the PATH it was registered with, no other variable, inside the task limit', T, () => {
  const s = serviceUnit({ name: 'review', project: 'my-repo', node: '/opt/node 26/bin/node', runner: '/p/my-repo/.claude/crons/run.mjs', cwd: '/p/wt', env: { PATH: '/usr/bin:/bin', BITBUCKET_TOKEN: 'sekret', HOME: '/home/x' } });
  assert.match(s, /^Type=oneshot$/m);
  assert.match(s, /^WorkingDirectory=\/p\/wt$/m);
  assert.match(s, /^ExecStart="\/opt\/node 26\/bin\/node" "\/p\/my-repo\/\.claude\/crons\/run\.mjs" review$/m);
  assert.match(s, /^Environment="PATH=\/usr\/bin:\/bin"$/m);
  assert.match(s, /^TimeoutStartSec=120min$/m);
  assert.ok(!s.includes('sekret') && !s.includes('HOME='), 'a secret never goes into a unit');
});

test('a path is written so systemd reads it back unchanged: specifiers, variables, quotes; a line break is refused', T, () => {
  const s = serviceUnit({ name: 'n', project: 'p', node: '/n', runner: '/a 100%/$HOME/"q"/run.mjs', cwd: '/w 50%', env: {} });
  assert.match(s, /^ExecStart="\/n" "\/a 100%%\/\$\$HOME\/\\"q\\"\/run\.mjs" n$/m);
  assert.match(s, /^WorkingDirectory=\/w 50%%$/m);
  assert.throws(() => serviceUnit({ name: 'n', project: 'p', node: '/n', runner: '/a\nb/run.mjs', cwd: '/w', env: {} }), /line break/);
});

test('the timer is persistent, so a start missed while the machine was off runs at the next boot', T, () => {
  const t = timerUnit({ name: 'review', project: 'r', cal: { days: WEEK, starts: [540] } });
  assert.match(t, /^OnCalendar=Mon,Tue,Wed,Thu,Fri \*-\*-\* 09:00:00$/m);
  assert.match(t, /^Persistent=true$/m);
  assert.match(t, /^WantedBy=timers\.target$/m);
});

test('a repository folder with characters a unit name cannot hold still gives a valid name', T, () => {
  assert.equal(unitName('/p/My Repo (2)', 'pr-review'), 'eos-cron-My_Repo__2_.pr-review');
  assert.equal(unitName('/p/app.web', 'review'), 'eos-cron-app.web.review');
});

test('sync refuses to go on when systemctl does, and says which call failed', T, (t) => {
  const { systemctl } = fake({ enable: { status: 1, stdout: '', stderr: 'Failed to connect to bus' } });
  assert.throws(() => sync({ repo: '/p/r', name: 'x', cal: { days: WEEK, starts: [540] }, node: '/n', runner: '/p/r/.claude/crons/run.mjs', cwd: '/p/r', env: {}, systemctl, unitDir: scratch(t) }),
    /systemctl --user enable eos-cron-r\.x\.timer failed: Failed to connect to bus/);
});

const SHOW = `Id=eos-cron-my-repo.review.timer
ActiveState=active
NextElapseUSecRealtime=Mon 2026-12-21 12:00:00 UTC
LastTriggerUSec=Fri 2026-12-18 21:00:00 UTC

ExecMainStartTimestamp=Fri 2026-12-18 21:00:01 UTC
ExecMainStatus=0
Id=eos-cron-my-repo.review.service
ActiveState=inactive

Id=eos-cron-my-repo.paused.timer
ActiveState=inactive
NextElapseUSecRealtime=
LastTriggerUSec=Sun 2026-12-20 22:00:00 UTC

ExecMainStartTimestamp=n/a
ExecMainStatus=0
Id=eos-cron-my-repo.paused.service
ActiveState=inactive

Id=eos-cron-other.busy.timer
ActiveState=active
NextElapseUSecRealtime=Mon 2026-12-21 09:00:00 UTC

ExecMainStartTimestamp=Sun 2026-12-20 23:00:00 UTC
ExecMainStatus=0
Id=eos-cron-other.busy.service
ActiveState=activating
`;

test('list reads what each timer runs from its files and its state from one show, in the words the cockpit reads', T, (t) => {
  const unitDir = scratch(t);
  const put = (unit, runner, cwd) => {
    fs.writeFileSync(path.join(unitDir, `${unit}.timer`), timerUnit({ name: 'x', project: 'p', cal: { days: WEEK, starts: [540] } }));
    fs.writeFileSync(path.join(unitDir, `${unit}.service`), serviceUnit({ name: 'x', project: 'p', node: '/n', runner, cwd, env: {} }));
  };
  put('eos-cron-my-repo.review', '/p/my-repo/.claude/crons/run.mjs', '/p/wt 100%');
  put('eos-cron-my-repo.paused', '/p/my-repo/.claude/crons/run.mjs', '/p/wt');
  put('eos-cron-other.busy', '/p/other/.claude/crons/run.mjs', '/p/other');
  fs.writeFileSync(path.join(unitDir, 'docker.service'), '[Service]\n');
  const { calls, systemctl } = fake({ show: { status: 0, stdout: SHOW } });
  const rows = list({ systemctl, unitDir });
  assert.equal(calls.length, 1, 'one systemctl call for every job');
  assert.match(calls[0], /^show -p \S+ eos-cron-my-repo\.paused\.timer eos-cron-my-repo\.paused\.service eos-cron-my-repo\.review\.timer/);
  assert.deepEqual(rows.find((r) => r.job === 'review'), { task: 'eos-cron-my-repo.review', project: 'my-repo', job: 'review', next: '2026-12-21T12:00:00.000Z', last: '2026-12-18T21:00:01.000Z',
    result: 0, status: 'Ready', runner: '/p/my-repo/.claude/crons/run.mjs', cwd: '/p/wt 100%' });
  assert.deepEqual(['paused', 'busy'].map((j) => { const r = rows.find((x) => x.job === j); return [r.status, r.next, r.last, r.result]; }), [['Disabled', null, null, null], ['Running', '2026-12-21T09:00:00.000Z', '2026-12-20T23:00:00.000Z', 0]],
    'a timer that only started has a LastTriggerUSec but no last start');
});

test('list with no eos-cron unit asks systemctl nothing, and a missing folder is no job', T, (t) => {
  const { calls, systemctl } = fake();
  assert.deepEqual(list({ systemctl, unitDir: path.join(scratch(t), 'none') }), []);
  assert.equal(calls.length, 0);
});

test('pause, resume and run-now drive the timer; run-now never waits for the start; remove deletes both units', T, (t) => {
  const unitDir = scratch(t);
  const unit = 'eos-cron-r.review';
  for (const ext of ['timer', 'service']) fs.writeFileSync(path.join(unitDir, `${unit}.${ext}`), '');
  const { calls, systemctl } = fake();
  for (const action of ['pause', 'resume', 'run-now']) assert.equal(act({ action, repo: '/p/r', name: 'review', systemctl, unitDir }).task, unit);
  assert.deepEqual(calls, [`disable --now ${unit}.timer`, `enable --now ${unit}.timer`, `start --no-block ${unit}.service`]);
  calls.length = 0;
  act({ action: 'remove', repo: '/p/r', name: 'review', systemctl, unitDir });
  assert.deepEqual(calls, [`disable --now ${unit}.timer`, 'daemon-reload', `reset-failed ${unit}.service`]);
  assert.deepEqual(fs.readdirSync(unitDir), []);
  assert.throws(() => act({ action: 'pause', repo: '/p/r', name: 'review', systemctl, unitDir }), /not registered: run sync first/);
});

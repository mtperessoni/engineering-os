// The macOS scheduler of tools/cron (portability): offline, launchctl faked, agents in a scratch folder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { intervals, plist, labelOf, nextStart, sync, list, act } from './launchd.mjs';

const T = { timeout: 10000 };
const scratch = (t) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-launchd-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
const LOADED = { status: 0, stdout: 'gui/501/x = {\n\tstate = not running\n\truns = 3\n\tlast exit code = 0\n}\n' };
const RUNNING = { status: 0, stdout: 'gui/501/x = {\n\tstate = running\n\tpid = 4242\n\tlast exit code = (never exited)\n}\n' };
const ABSENT = { status: 113, stdout: '', stderr: 'Could not find service "x" in domain for user gui: 501' };
const fake = (state) => {
  const calls = [];
  const launchctl = (args) => { calls.push(args.join(' ')); return args[0] === 'print' ? state : { status: 0, stdout: '', stderr: '' }; };
  return { calls, launchctl };
};

test('one calendar entry per start; an every-day job names no weekday, Sunday is 0', T, () => {
  assert.deepEqual(intervals({ days: [0, 1, 2, 3, 4, 5, 6], starts: [540, 570] }), [{ Hour: 9, Minute: 0 }, { Hour: 9, Minute: 30 }]);
  assert.deepEqual(intervals({ days: [0, 5], starts: [540] }), [{ Weekday: 0, Hour: 9, Minute: 0 }, { Weekday: 5, Hour: 9, Minute: 0 }]);
});

test('the agent runs the runner in the job folder with the PATH it was registered with, no other variable, escaped', T, () => {
  const x = plist({ label: 'com.engineering-os.cron.r.review', node: '/opt/node', runner: '/p/R&D/.claude/crons/run.mjs', name: 'review', cwd: '/p/<wt>', cal: { days: [1], starts: [540] }, env: { PATH: '/usr/bin', BITBUCKET_TOKEN: 'sekret' } });
  assert.match(x, /<key>ProgramArguments<\/key>\s*<array><string>\/opt\/node<\/string><string>\/p\/R&amp;D\/\.claude\/crons\/run\.mjs<\/string><string>review<\/string><\/array>/);
  assert.match(x, /<key>WorkingDirectory<\/key><string>\/p\/&lt;wt&gt;<\/string>/);
  assert.match(x, /<key>PATH<\/key><string>\/usr\/bin<\/string>/);
  assert.match(x, /<dict><key>Weekday<\/key><integer>1<\/integer><key>Hour<\/key><integer>9<\/integer><key>Minute<\/key><integer>0<\/integer><\/dict>/);
  assert.ok(!x.includes('sekret'), 'a secret never goes into a plist');
  assert.throws(() => plist({ label: 'l', node: '/n', runner: '/a\u0001/run.mjs', name: 'n', cwd: '/w', cal: { days: [1], starts: [540] }, env: {} }), /control character/);
});

test('the label keeps a valid reverse-DNS shape whatever the repository folder is called', T, () => {
  assert.equal(labelOf('/p/My Repo', 'pr-review'), 'com.engineering-os.cron.My_Repo.pr-review');
});

test('the next start is worked out from the calendar, since launchd does not tell it', T, () => {
  const fri = new Date(2026, 11, 18, 19, 0); // a Friday, after the last start of the day
  const week = intervals({ days: [1, 2, 3, 4, 5], starts: [540, 1080] });
  assert.equal(nextStart(week, fri), new Date(2026, 11, 21, 9, 0).toISOString(), 'Monday 09:00');
  assert.equal(nextStart(intervals({ days: [0, 1, 2, 3, 4, 5, 6], starts: [1200] }), fri), new Date(2026, 11, 18, 20, 0).toISOString(), 'today, later');
  assert.equal(nextStart([], fri), null);
});

test('sync writes the agent, enables it and reloads it when loaded, so a changed calendar applies at once', T, (t) => {
  const agentDir = scratch(t);
  const { calls, launchctl } = fake(LOADED);
  const out = sync({ repo: '/p/r', name: 'review', cal: { days: [1], starts: [540] }, node: '/n', runner: '/p/r/.claude/crons/run.mjs', cwd: '/p/r', env: {}, launchctl, agentDir, uid: 501 });
  const label = 'com.engineering-os.cron.r.review', file = path.join(agentDir, `${label}.plist`);
  assert.deepEqual(out, { task: label, cwd: '/p/r' });
  assert.deepEqual(calls, [`print gui/501/${label}`, `enable gui/501/${label}`, `bootout gui/501/${label}`, `bootstrap gui/501 ${file}`]);
  assert.ok(fs.existsSync(file));
});

test('a start under way is never stopped: sync, pause and remove wait for it; run-now and resume do not', T, (t) => {
  const agentDir = scratch(t);
  const { calls, launchctl } = fake(RUNNING);
  const base = { repo: '/p/r', name: 'review', launchctl, agentDir, uid: 501 };
  assert.throws(() => sync({ ...base, cal: { days: [1], starts: [540] }, node: '/n', runner: '/r', cwd: '/w', env: {} }), /running a start now/);
  assert.deepEqual(fs.readdirSync(agentDir), [], 'nothing written');
  fs.writeFileSync(path.join(agentDir, 'com.engineering-os.cron.r.review.plist'), '');
  for (const action of ['pause', 'remove']) assert.throws(() => act({ ...base, action }), /running a start now/);
  assert.ok(!calls.some((c) => /^(bootout|disable)/.test(c)));
  act({ ...base, action: 'run-now' });
  assert.equal(calls.at(-1), 'kickstart gui/501/com.engineering-os.cron.r.review', 'kickstart without -k leaves the running start alone');
});

test('pause disables and unloads; resume enables and loads; run-now needs it loaded; remove unloads and deletes', T, (t) => {
  const agentDir = scratch(t);
  const label = 'com.engineering-os.cron.r.review', target = `gui/501/${label}`, file = path.join(agentDir, `${label}.plist`);
  const base = { repo: '/p/r', name: 'review', agentDir, uid: 501 };
  assert.throws(() => act({ ...base, action: 'pause', launchctl: fake(LOADED).launchctl }), /not registered: run sync first/);
  fs.writeFileSync(file, '');
  let f = fake(LOADED); act({ ...base, action: 'pause', launchctl: f.launchctl });
  assert.deepEqual(f.calls, [`print ${target}`, `disable ${target}`, `bootout ${target}`]);
  f = fake(ABSENT); act({ ...base, action: 'resume', launchctl: f.launchctl });
  assert.deepEqual(f.calls, [`print ${target}`, `enable ${target}`, `bootstrap gui/501 ${file}`]);
  assert.throws(() => act({ ...base, action: 'run-now', launchctl: fake(ABSENT).launchctl }), /paused: resume it first/);
  f = fake(LOADED); act({ ...base, action: 'remove', launchctl: f.launchctl });
  assert.deepEqual(f.calls, [`print ${target}`, `bootout ${target}`]);
  assert.ok(!fs.existsSync(file));
});

test('list reads what each agent runs from its plist and its state from launchctl print, in the words the cockpit reads', T, (t) => {
  const agentDir = scratch(t);
  const write = (label, cal) => fs.writeFileSync(path.join(agentDir, `${label}.plist`), plist({ label, node: '/n', runner: '/p/R&D/.claude/crons/run.mjs', name: 'x', cwd: '/p/wt', cal, env: {} }));
  write('com.engineering-os.cron.my-repo.review', { days: [1, 2, 3, 4, 5], starts: [540] });
  write('com.engineering-os.cron.my-repo.paused', { days: [1], starts: [540] });
  write('com.engineering-os.cron.other.busy', { days: [1], starts: [540] });
  fs.writeFileSync(path.join(agentDir, 'com.apple.other.plist'), '');
  const state = { review: LOADED, paused: ABSENT, busy: RUNNING };
  const launchctl = (args) => state[args[1].split('.').at(-1)];
  const now = new Date(2026, 11, 18, 19, 0);
  const rows = list({ launchctl, agentDir, uid: 501, now });
  assert.deepEqual(rows.map((r) => r.task), ['com.engineering-os.cron.my-repo.paused', 'com.engineering-os.cron.my-repo.review', 'com.engineering-os.cron.other.busy']);
  assert.deepEqual(rows[1], { task: 'com.engineering-os.cron.my-repo.review', project: 'my-repo', job: 'review', next: new Date(2026, 11, 21, 9, 0).toISOString(), last: null,
    result: 0, status: 'Ready', runner: '/p/R&D/.claude/crons/run.mjs', cwd: '/p/wt' });
  assert.deepEqual([rows[0].status, rows[0].next, rows[2].status, rows[2].result], ['Disabled', null, 'Running', null]);
  assert.deepEqual(list({ launchctl, agentDir: path.join(agentDir, 'none'), uid: 501 }), []);
});

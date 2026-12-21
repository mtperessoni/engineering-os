// Scheduled jobs that belong to each project (plan 021). Installs the self-contained runner into a repository and
// registers each job in the machine's scheduler: the Windows Task Scheduler under \Claude Crons\<project>\<job>, a
// systemd --user timer eos-cron-<project>.<job> on Linux (systemd.mjs), a launchd agent
// com.engineering-os.cron.<project>.<job> on macOS (launchd.mjs). The job file (<repo>/.claude/crons/<job>.json) is the
// definition; the task is derived from it by `sync`. Nothing here is needed at run time: removing Core leaves every
// task, runner and job working.
//
// node tools/cron/cron.mjs install  --repo <path>                copy the runner, exclude .claude/crons/ from git
// node tools/cron/cron.mjs sync     --repo <path> --job <name>   validate the job and (re)create its task
// node tools/cron/cron.mjs check    --repo <path> --job <name>   triage now, print each open PR with its reason
// node tools/cron/cron.mjs list                                   every registered job's task with next start and status
// node tools/cron/cron.mjs pause|resume|remove|run-now --repo <path> --job <name>
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { credentials, daysOf, everyMin, toMin, validateJob } from './runner.mjs';
import * as launchd from './launchd.mjs';
import * as systemd from './systemd.mjs';

export { validateJob };

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = '\\Claude Crons\\';
const EXCLUDE = '.claude/crons/';
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const cronDir = (repo) => path.join(repo, '.claude', 'crons');

/** The machine's scheduler: the Task Scheduler on Windows, launchd on macOS, systemd --user on Linux. */
export function schedulerOf(platform = process.platform) {
  if (platform === 'win32') return 'schtasks';
  if (platform === 'darwin') return 'launchd';
  if (platform === 'linux') return 'systemd';
  throw new Error(`no scheduler for ${platform}: tools/cron drives the Windows Task Scheduler, launchd or systemd --user`);
}

/** The job's task as its scheduler names it. */
export function taskPath(repo, name, platform = process.platform) {
  const s = schedulerOf(platform);
  if (s === 'systemd') return systemd.unitName(repo, name);
  if (s === 'launchd') return launchd.labelOf(repo, name);
  return `${ROOT}${path.basename(path.resolve(repo))}\\${name}`;
}

/** The seams a caller passed, so a scheduler module's own defaults hold for the rest. */
const seams = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** The starts of a job as a calendar, for the schedulers that take one (systemd OnCalendar=, launchd
 *  StartCalendarInterval): its days (0 = Sunday) and the minutes of the day from `from` to `to` inclusive, every
 *  `every`: the starts the Task Scheduler's daily repetition gives. A shape no calendar can hold is refused, never
 *  approximated. */
export function calendarOf(job) {
  const days = daysOf(job.days), step = everyMin(job.every);
  if (!days?.length) throw new Error(`cannot map days "${job.days}" to a calendar: use daily, mon-fri or a list like mon,wed,fri`);
  if (!step) throw new Error(`cannot map every "${job.every}" to a calendar: use a number of minutes or hours, like 30m or 3h`);
  if (step > 1440) throw new Error(`cannot map every "${job.every}" to a calendar: it is longer than a day, and the starts restart each day at from; choose the days instead`);
  if (!HHMM.test(String(job.from)) || !HHMM.test(String(job.to)) || toMin(job.from) >= toMin(job.to)) throw new Error(`cannot map the window ${job.from}-${job.to} to a calendar: from and to must be HH:MM with from before to`);
  const starts = [];
  for (let m = toMin(job.from); m <= toMin(job.to); m += step) starts.push(m);
  return { days, starts };
}

const iso = (min) => `PT${Math.floor(min / 60) ? `${Math.floor(min / 60)}H` : ''}${min % 60 ? `${min % 60}M` : ''}` || 'PT0M';
const xmlEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Task Scheduler XML: hidden through conhost --headless, weekly on the job's days (daily when every day), repeated
 *  every `every` from `from` to `to` inclusive, only while the owner is logged on, with explicit settings. */
export function taskXml(job, { runner, name, node, cwd, user, description = '' }) {
  const days = daysOf(job.days);
  const span = toMin(job.to) - toMin(job.from) + 1;
  const sched = days.length === 7
    ? '<ScheduleByDay><DaysInterval>1</DaysInterval></ScheduleByDay>'
    : `<ScheduleByWeek><DaysOfWeek>${days.map((d) => `<${WEEKDAY[d]} />`).join('')}</DaysOfWeek><WeeksInterval>1</WeeksInterval></ScheduleByWeek>`;
  const today = new Date();
  const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  return `<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.4" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo>
    <Description>${xmlEsc(description || `Claude cron ${name} (Engineering OS plan 021)`)}</Description>
  </RegistrationInfo>
  <Triggers>
    <CalendarTrigger>
      <Repetition>
        <Interval>${iso(everyMin(job.every))}</Interval>
        <Duration>${iso(span)}</Duration>
        <StopAtDurationEnd>false</StopAtDurationEnd>
      </Repetition>
      <StartBoundary>${date}T${job.from}:00</StartBoundary>
      <Enabled>true</Enabled>
      ${sched}
    </CalendarTrigger>
  </Triggers>
  <Principals>
    <Principal id="Author">
      <UserId>${xmlEsc(user)}</UserId>
      <LogonType>InteractiveToken</LogonType>
      <RunLevel>LeastPrivilege</RunLevel>
    </Principal>
  </Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <StartWhenAvailable>true</StartWhenAvailable>
    <RunOnlyIfNetworkAvailable>true</RunOnlyIfNetworkAvailable>
    <AllowStartOnDemand>true</AllowStartOnDemand>
    <Enabled>true</Enabled>
    <ExecutionTimeLimit>PT2H</ExecutionTimeLimit>
    <Priority>7</Priority>
  </Settings>
  <Actions Context="Author">
    <Exec>
      <Command>conhost.exe</Command>
      <Arguments>--headless "${xmlEsc(node)}" "${xmlEsc(runner)}" ${xmlEsc(name)}</Arguments>
      <WorkingDirectory>${xmlEsc(cwd)}</WorkingDirectory>
    </Exec>
  </Actions>
</Task>
`;
}

function gitSync(args, cwd) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', windowsHide: true });
  return { status: r.status, stdout: (r.stdout ?? '').trim() };
}

function schtasksSync(args) {
  const r = spawnSync('schtasks', args, { encoding: 'utf8', windowsHide: true });
  return { status: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
}

/** Copies the runner into <repo>/.claude/crons/run.mjs (an update overwrites it) and keeps the folder out of git. */
export function install({ repo, git = gitSync }) {
  const dir = cronDir(repo);
  fs.mkdirSync(dir, { recursive: true });
  const runner = path.join(dir, 'run.mjs');
  fs.copyFileSync(path.join(HERE, 'runner.mjs'), runner);
  const common = git(['rev-parse', '--git-common-dir'], repo);
  if (common.status !== 0) throw new Error(`${repo} is not a git repository`);
  const exclude = path.join(path.resolve(repo, common.stdout), 'info', 'exclude');
  const text = fs.existsSync(exclude) ? fs.readFileSync(exclude, 'utf8') : '';
  if (!text.split(/\r?\n/).includes(EXCLUDE)) {
    fs.mkdirSync(path.dirname(exclude), { recursive: true });
    fs.appendFileSync(exclude, `${text && !text.endsWith('\n') ? '\n' : ''}# Claude crons (Engineering OS plan 021)\n${EXCLUDE}\n`);
  }
  return { runner };
}

const readJob = (repo, name) => {
  const file = path.join(cronDir(repo), `${name}.json`);
  if (!fs.existsSync(file)) throw new Error(`no job file ${file}`);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
};

/** Validates the job and creates or replaces its task. `schtasks` (Windows), `systemctl` and `unitDir` (Linux),
 *  `launchctl`, `agentDir` and `uid` (macOS) are the scheduler's seams. */
export function sync({ repo, name, schtasks = schtasksSync, systemctl, unitDir, launchctl, agentDir, uid, platform = process.platform, env = process.env, node = process.execPath, user = `${env.USERDOMAIN ?? os.hostname()}\\${env.USERNAME ?? os.userInfo().username}`, tasks = () => list({ platform, systemctl, unitDir, launchctl, agentDir, uid }) }) {
  const scheduler = schedulerOf(platform);
  const job = readJob(repo, name);
  const errs = validateJob(job, { env, name });
  if (errs.length) throw new Error(`${name}: ${errs.join('; ')}`);
  const runner = path.join(cronDir(repo), 'run.mjs');
  if (!fs.existsSync(runner)) throw new Error(`no runner in ${repo}: run install first`);
  const cal = scheduler === 'schtasks' ? null : calendarOf(job); // before anything is replaced
  // The task path names the repository by its folder: never replace the task of another repository with the same name.
  const clash = tasks().find((t) => t.task === taskPath(repo, name, platform) && t.runner && path.resolve(t.runner).toLowerCase() !== path.resolve(runner).toLowerCase());
  if (clash) throw new Error(`${clash.task} belongs to another repository (${clash.runner}); rename the job`);
  const cwd = path.resolve(repo, job.cwd ?? '.');
  if (scheduler === 'systemd') return systemd.sync({ repo, name, cal, node, runner: path.resolve(runner), cwd, env, ...seams({ systemctl, unitDir }) });
  if (scheduler === 'launchd') return launchd.sync({ repo, name, cal, node, runner: path.resolve(runner), cwd, env, ...seams({ launchctl, agentDir, uid }) });
  const xml = taskXml(job, { runner: path.resolve(runner), name, node, cwd, user });
  const file = path.join(os.tmpdir(), `claude-cron-${process.pid}-${name}.xml`);
  fs.writeFileSync(file, Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(xml.replace(/\n/g, '\r\n'), 'utf16le')]));
  const task = taskPath(repo, name, platform);
  try {
    const r = schtasks(['/create', '/tn', task, '/xml', file, '/f']);
    if (r.status !== 0) throw new Error(`schtasks /create failed: ${(r.stderr || r.stdout).trim()}`);
  } finally {
    fs.rmSync(file, { force: true });
  }
  return { task, cwd };
}

// schtasks /query prints in the console's code page and the Windows language; Get-ScheduledTask gives the state's
// English name and dates as numbers, so the list reads the same on every machine.
const LIST_PS = "$ErrorActionPreference='Stop'; $t = @(Get-ScheduledTask -TaskPath '\\Claude Crons\\*' -ErrorAction SilentlyContinue); "
  + "@($t | ForEach-Object { $i = $_ | Get-ScheduledTaskInfo; [pscustomobject]@{ path = $_.TaskPath; name = $_.TaskName; state = \"$($_.State)\"; "
  + "next = $i.NextRunTime; last = $i.LastRunTime; result = $i.LastTaskResult; args = $_.Actions[0].Arguments; cwd = $_.Actions[0].WorkingDirectory } }) | ConvertTo-Json -Depth 3";

function psSync(script) {
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `[Console]::OutputEncoding=[Text.Encoding]::UTF8; ${script}`], { encoding: 'utf8', windowsHide: true, timeout: 60000 });
  return { status: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
}

/** A PowerShell date: `/Date(ms)/` from ConvertTo-Json, or an ISO string. Null when unset (year 1999 or earlier). */
const psDate = (v) => {
  const ms = /\/Date\((-?\d+)\)\//.exec(String(v ?? ''))?.[1];
  const t = ms ? Number(ms) : Date.parse(v ?? '');
  return Number.isFinite(t) && t > Date.UTC(2000, 0, 1) ? new Date(t).toISOString() : null;
};

/** Every registered job's task (under \Claude Crons\, an eos-cron-* timer or a com.engineering-os.cron.* agent) with its
 *  next and last start, state, runner and working folder. */
export function list({ ps = psSync, systemctl, unitDir, launchctl, agentDir, uid, platform = process.platform } = {}) {
  const scheduler = schedulerOf(platform);
  if (scheduler === 'systemd') return systemd.list(seams({ systemctl, unitDir }));
  if (scheduler === 'launchd') return launchd.list(seams({ launchctl, agentDir, uid }));
  const r = ps(LIST_PS);
  if (r.status !== 0) throw new Error(`Get-ScheduledTask failed: ${(r.stderr || r.stdout).trim().slice(0, 300)}`);
  const text = r.stdout.trim();
  if (!text) return [];
  const parsed = JSON.parse(text);
  return (Array.isArray(parsed) ? parsed : [parsed]).map((t) => {
    const task = `${t.path}${t.name}`;
    const [project, job] = task.slice(ROOT.length).split('\\');
    const runner = [...String(t.args ?? '').matchAll(/"([^"]+)"/g)].map((m) => m[1]).find((p) => p.endsWith('run.mjs')) ?? null;
    return { task, project, job, next: psDate(t.next), last: psDate(t.last), result: t.result ?? null, status: t.state, runner, cwd: t.cwd ?? null };
  });
}

/** names: the project's credential variables (plan 045 D3), as the job's check.user_env and check.token_env name them. */
function bitbucketGet(names = null) {
  const c = credentials({ names });
  if (!c) throw new Error(`no Bitbucket credentials: ${names ? `set ${names.user} and ${names.token}` : 'BITBUCKET_USER/BITBUCKET_TOKEN or ~/.netrc'}`);
  const auth = `Basic ${Buffer.from(`${c.user}:${c.password}`).toString('base64')}`;
  return async (url) => {
    const r = await fetch(url, { headers: { Authorization: auth, Accept: 'application/json' } });
    if (!r.ok) throw new Error(`Bitbucket ${r.status} on ${new URL(url).pathname}`);
    return r.json();
  };
}

/** The owner's Bitbucket account uuid, the job's `me`: from /2.0/user, else (a token without the account scope) from
 *  the open or merged PRs of `repo` that `nickname` authored. */
export async function whoami({ repo, nickname, names = null, http = bitbucketGet(names) }) {
  let why = '';
  try {
    const u = await http('https://api.bitbucket.org/2.0/user');
    if (u?.uuid) return { uuid: u.uuid, via: `the token's account: ${u.display_name ?? '?'} (${u.nickname ?? '?'})` };
  } catch (e) { why = e.message; /* a token without the account scope: try the PRs */ }
  if (!nickname) throw new Error(`this token cannot read the account (${why}): pass --nickname <your Bitbucket nickname>`);
  for (const state of ['OPEN', 'MERGED']) {
    const page = await http(`https://api.bitbucket.org/2.0/repositories/${repo}/pullrequests?state=${state}&pagelen=50&fields=values.id,values.author.uuid,values.author.nickname,values.author.display_name`);
    const hit = (page.values ?? []).find((p) => p.author?.nickname === nickname);
    if (hit) return { uuid: hit.author.uuid, via: `the author of PR #${hit.id}: ${hit.author.display_name ?? '?'} (${nickname}); confirm it is you` };
  }
  throw new Error(`no PR of ${repo} authored by ${nickname}`);
}

/** The credential variables whoami reads: both named, or neither (then the generic ones). One alone would fall back
 *  to another company's login, so it is refused. */
export function namesFrom(user, token) {
  if (Boolean(user) !== Boolean(token)) throw new Error('whoami: name both --user-env and --token-env, or neither');
  return user ? { user, token } : null;
}

const ACTIONS = { pause: ['/change', '/disable'], resume: ['/change', '/enable'], remove: ['/delete', '/f'], 'run-now': ['/run'] };

/** pause, resume, remove or run-now on one job's task. */
export function act({ action, repo, name, schtasks = schtasksSync, systemctl, unitDir, launchctl, agentDir, uid, platform = process.platform }) {
  const scheduler = schedulerOf(platform);
  if (!ACTIONS[action]) throw new Error(`unknown action ${action}`);
  if (scheduler === 'systemd') return systemd.act({ action, repo, name, ...seams({ systemctl, unitDir }) });
  if (scheduler === 'launchd') return launchd.act({ action, repo, name, ...seams({ launchctl, agentDir, uid }) });
  const [verb, ...flags] = ACTIONS[action];
  const task = taskPath(repo, name, platform);
  const r = schtasks([verb, '/tn', task, ...flags]);
  if (r.status !== 0) throw new Error(`schtasks ${verb} failed: ${(r.stderr || r.stdout).trim()}`);
  return { task };
}

function main(argv) {
  const opt = (k) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : undefined; };
  const cmd = argv[0];
  const repo = opt('repo') ? path.resolve(opt('repo')) : undefined;
  const name = opt('job');
  const need = (...xs) => { if (xs.some((x) => !x)) throw new Error(`${cmd} needs --repo${cmd === 'install' ? '' : ' and --job'}`); };
  if (cmd === 'install') { need(repo); console.log(`runner: ${install({ repo }).runner}`); return 0; }
  if (cmd === 'sync') { need(repo, name); const s = sync({ repo, name }); console.log(`task: ${s.task} (runs in ${s.cwd})`); return 0; }
  if (cmd === 'check') {
    need(repo, name);
    const r = spawnSync(process.execPath, [path.join(cronDir(repo), 'run.mjs'), name, '--check-only'], { cwd: repo, encoding: 'utf8', windowsHide: true });
    process.stdout.write(r.stdout); process.stderr.write(r.stderr);
    return r.status ?? 1;
  }
  if (cmd === 'whoami') {
    if (!opt('bitbucket')) throw new Error('whoami needs --bitbucket <workspace>/<repo> [--nickname <name>] [--user-env <VAR> --token-env <VAR>]');
    const names = namesFrom(opt('user-env'), opt('token-env'));
    return whoami({ repo: opt('bitbucket'), nickname: opt('nickname'), names }).then(({ uuid, via }) => { console.log(`${uuid}\t${via}`); return 0; });
  }
  if (cmd === 'list') { for (const t of list()) console.log(`${t.task}\t${t.status}\tnext ${t.next}\t${t.cwd ?? ''}`); return 0; }
  if (ACTIONS[cmd]) { need(repo, name); console.log(`${cmd}: ${act({ action: cmd, repo, name }).task}`); return 0; }
  console.error('usage: cron.mjs install|sync|check|list|pause|resume|remove|run-now [--repo <path>] [--job <name>] | whoami --bitbucket <workspace>/<repo> [--nickname <name>] [--user-env <VAR> --token-env <VAR>]');
  return 2;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  Promise.resolve().then(() => main(process.argv.slice(2))).then((code) => { process.exitCode = code; }, (e) => { console.error(e.message); process.exitCode = 1; });
}

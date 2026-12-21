// The macOS scheduler of tools/cron (plan 021): each job is a launchd user agent,
// ~/Library/LaunchAgents/com.engineering-os.cron.<project>.<job>.plist, loaded in the owner's gui/<uid> domain, so it runs
// only while the owner is logged in, as on Windows. StartCalendarInterval lists one entry per start (weekday, hour,
// minute); launchd folds the starts missed while asleep into one on wake and never starts a second copy while one runs.
// launchd has no run-time limit: the runner's budget keeps a start inside the task limit. A loaded job is unloaded only
// between starts, since unloading stops a running start. cron.mjs calls this module; nothing here is needed at run time.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const PREFIX = 'com.engineering-os.cron.';

export const agentDirOf = () => path.join(os.homedir(), 'Library', 'LaunchAgents');
/** The label's project part keeps letters, digits and `_.-`; the job's name has no dot, so the last dot parts them. */
export const labelOf = (repo, name) => `${PREFIX}${path.basename(path.resolve(repo)).replace(/[^A-Za-z0-9_.-]/g, '_')}.${name}`;

export function launchctlSync(args) {
  const r = spawnSync('launchctl', args, { encoding: 'utf8', windowsHide: true, timeout: 60000 });
  if (r.error) return { status: null, stdout: '', stderr: r.error.message };
  return { status: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
}

/** The StartCalendarInterval entries of a calendar ({ days, starts } from cron.mjs calendarOf); Weekday 0 is Sunday,
 *  and an every-day job names no weekday. */
export function intervals({ days, starts }) {
  const at = (m) => ({ Hour: Math.floor(m / 60), Minute: m % 60 });
  return days.length === 7 ? starts.map(at) : days.flatMap((d) => starts.map((m) => ({ Weekday: d, ...at(m) })));
}

const esc = (s) => {
  if (/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(String(s))) throw new Error(`a plist string cannot hold a control character: ${JSON.stringify(s)}`);
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
};
const str = (s) => `<string>${esc(s)}</string>`;

/** The agent: the runner once per start, in the background, with the PATH and CLAUDE_BIN of the shell that registered it
 *  (an agent does not read the login shell's variables). No other variable: a secret never goes into a plist. */
export function plist({ label, node, runner, name, cwd, cal, env = process.env }) {
  const vars = ['PATH', 'CLAUDE_BIN'].filter((k) => env[k]).map((k) => `<key>${k}</key>${str(env[k])}`);
  const entries = intervals(cal).map((e) => `    <dict>${Object.entries(e).map(([k, v]) => `<key>${k}</key><integer>${v}</integer>`).join('')}</dict>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>${str(label)}
  <key>ProgramArguments</key>
  <array>${str(node)}${str(runner)}${str(name)}</array>
  <key>WorkingDirectory</key>${str(cwd)}
  <key>EnvironmentVariables</key>
  <dict>${vars.join('')}</dict>
  <key>ProcessType</key><string>Background</string>
  <key>StartCalendarInterval</key>
  <array>
${entries.join('\n')}
  </array>
</dict>
</plist>
`;
}

const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

/** The next start of the entries after `now`, in local time; null when there is none. */
export function nextStart(entries, now = new Date()) {
  let best = null;
  for (let d = 0; d <= 7; d += 1) {
    for (const e of entries) {
      const t = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, e.Hour ?? 0, e.Minute ?? 0);
      if (t > now && (e.Weekday === undefined || e.Weekday % 7 === t.getDay()) && (!best || t < best)) best = t;
    }
  }
  return best ? best.toISOString() : null;
}

const must = (launchctl, args) => {
  const r = launchctl(args);
  if (r.status !== 0) throw new Error(`launchctl ${args.join(' ')} failed: ${(r.stderr || r.stdout).trim().slice(0, 300)}`);
  return r;
};

/** loaded: the agent is in the domain; running: a start is under way. */
const stateOf = (launchctl, target) => {
  const r = launchctl(['print', target]);
  if (r.status !== 0) return { loaded: false, running: false, exit: null };
  const exit = /^\s*last exit code = (\d+)\s*$/m.exec(r.stdout)?.[1];
  return { loaded: true, running: /^\s*state = running\s*$/m.test(r.stdout), exit: exit === undefined ? null : Number(exit) };
};

const between = (label, s) => { if (s.running) throw new Error(`${label} is running a start now: try again when it ends`); };

/** Writes the agent and (re)loads it, enabled, so a changed calendar applies at once. */
export function sync({ repo, name, cal, node, runner, cwd, env = process.env, launchctl = launchctlSync, agentDir = agentDirOf(), uid = process.getuid?.() }) {
  const label = labelOf(repo, name), target = `gui/${uid}/${label}`, file = path.join(agentDir, `${label}.plist`);
  const s = stateOf(launchctl, target);
  between(label, s);
  fs.mkdirSync(agentDir, { recursive: true });
  fs.writeFileSync(file, plist({ label, node, runner, name, cwd, cal, env }));
  must(launchctl, ['enable', target]);
  if (s.loaded) must(launchctl, ['bootout', target]);
  must(launchctl, ['bootstrap', `gui/${uid}`, file]);
  return { task: label, cwd };
}

/** Every com.engineering-os.cron agent with its next start (worked out from its calendar: launchd does not tell it), last
 *  exit code, state in the Task Scheduler's words the cockpit reads, runner and working folder. */
export function list({ launchctl = launchctlSync, agentDir = agentDirOf(), uid = process.getuid?.(), now = new Date() } = {}) {
  let files = [];
  try { files = fs.readdirSync(agentDir).filter((f) => f.startsWith(PREFIX) && f.endsWith('.plist')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  return files.sort().map((f) => {
    const label = f.slice(0, -'.plist'.length);
    let text = '';
    try { text = fs.readFileSync(path.join(agentDir, f), 'utf8'); } catch { /* unreadable: the state still says something */ }
    const args = [.../<key>ProgramArguments<\/key>\s*<array>([\s\S]*?)<\/array>/.exec(text)?.[1]?.matchAll(/<string>([\s\S]*?)<\/string>/g) ?? []].map((m) => unesc(m[1]));
    const cwd = /<key>WorkingDirectory<\/key>\s*<string>([\s\S]*?)<\/string>/.exec(text)?.[1];
    const cal = /<key>StartCalendarInterval<\/key>\s*<array>([\s\S]*?)<\/array>/.exec(text)?.[1] ?? '';
    const entries = [...cal.matchAll(/<dict>([\s\S]*?)<\/dict>/g)].map((m) => Object.fromEntries([...m[1].matchAll(/<key>(Weekday|Hour|Minute)<\/key>\s*<integer>(\d+)<\/integer>/g)].map((x) => [x[1], Number(x[2])])));
    const s = stateOf(launchctl, `gui/${uid}/${label}`);
    const rest = label.slice(PREFIX.length);
    return {
      task: label, project: rest.slice(0, rest.lastIndexOf('.')), job: rest.slice(rest.lastIndexOf('.') + 1),
      next: s.loaded ? nextStart(entries, now) : null, last: null, result: s.exit,
      status: s.running ? 'Running' : s.loaded ? 'Ready' : 'Disabled',
      runner: args.find((a) => a.endsWith('run.mjs')) ?? null, cwd: cwd === undefined ? null : unesc(cwd),
    };
  });
}

/** pause, resume, remove or run-now on one job's agent. Pausing unloads it and keeps it disabled across logins. */
export function act({ action, repo, name, launchctl = launchctlSync, agentDir = agentDirOf(), uid = process.getuid?.() }) {
  const label = labelOf(repo, name), target = `gui/${uid}/${label}`, file = path.join(agentDir, `${label}.plist`);
  if (!fs.existsSync(file)) throw new Error(`${label} is not registered: run sync first`);
  const s = stateOf(launchctl, target);
  if (action === 'pause') {
    between(label, s);
    must(launchctl, ['disable', target]);
    if (s.loaded) must(launchctl, ['bootout', target]);
  } else if (action === 'resume') {
    must(launchctl, ['enable', target]);
    if (!s.loaded) must(launchctl, ['bootstrap', `gui/${uid}`, file]);
  } else if (action === 'run-now') {
    if (!s.loaded) throw new Error(`${label} is paused: resume it first`);
    must(launchctl, ['kickstart', target]);
  } else if (action === 'remove') {
    between(label, s);
    if (s.loaded) must(launchctl, ['bootout', target]);
    fs.rmSync(file, { force: true });
  } else throw new Error(`unknown action ${action}`);
  return { task: label };
}

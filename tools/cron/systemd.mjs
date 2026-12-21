// The Linux scheduler of tools/cron (plan 021): each job is a systemd --user timer and the service it starts, unit
// files in ~/.config/systemd/user/ named eos-cron-<project>.<job>. The timer holds the job's calendar (OnCalendar=, one
// line per minute of the hour its starts fall on); the service runs the repository's runner once. Persistent= runs a
// start missed while the machine was off, as StartWhenAvailable does on Windows; a start still running makes the next
// one a no-op (IgnoreNew); TimeoutStartSec= is the task limit. The user manager runs without a login only with lingering
// on (`loginctl enable-linger`). cron.mjs calls this module; nothing here is needed at run time.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { TASK_LIMIT_MIN } from './runner.mjs';

export const PREFIX = 'eos-cron-';
const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const pad = (n) => String(n).padStart(2, '0');

export const unitDirOf = (env = process.env) => path.join(env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'systemd', 'user');
/** A unit name takes letters, digits and `_.-` only; the job's name already does, so a dot parts it from the project. */
export const unitName = (repo, name) => `${PREFIX}${path.basename(path.resolve(repo)).replace(/[^A-Za-z0-9_.-]/g, '_')}.${name}`;

/** A user systemctl, in UTC and the C locale so `show` prints dates one way on every machine. */
export function systemctlSync(args) {
  const r = spawnSync('systemctl', ['--user', ...args], { encoding: 'utf8', windowsHide: true, timeout: 60000, env: { ...process.env, TZ: 'UTC', LC_ALL: 'C' } });
  if (r.error) return { status: null, stdout: '', stderr: r.error.message };
  return { status: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
}

/** The OnCalendar= lines of a calendar ({ days, starts } from cron.mjs calendarOf): starts grouped by their minute. */
export function onCalendar({ days, starts }) {
  const dow = days.length === 7 ? '' : `${days.map((d) => WEEKDAY[d]).join(',')} `;
  const byMinute = new Map();
  for (const m of starts) byMinute.set(m % 60, [...(byMinute.get(m % 60) ?? []), Math.floor(m / 60)]);
  return [...byMinute].sort((a, b) => a[0] - b[0]).map(([mm, hours]) => `${dow}*-*-* ${hours.map(pad).join(',')}:${pad(mm)}:00`);
}

const line = (s) => { if (/[\r\n]/.test(String(s))) throw new Error(`a unit file line cannot hold a line break: ${JSON.stringify(s)}`); return String(s); };
const spec = (s) => line(s).replace(/%/g, '%%'); // % starts a specifier in every unit setting
/** One double-quoted word; in ExecStart= `$` also starts a variable. */
const quote = (s, { exec = false } = {}) => {
  const q = spec(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `"${exec ? q.replace(/\$/g, '$$$$') : q}"`;
};

/** The service: runs the runner once, low priority, with the PATH and CLAUDE_BIN of the shell that registered it (a
 *  user unit does not read the login shell's variables). No other variable: a secret never goes into a unit. */
export function serviceUnit({ name, project, node, runner, cwd, env = process.env }) {
  const vars = ['PATH', 'CLAUDE_BIN'].filter((k) => env[k]).map((k) => `Environment=${quote(`${k}=${env[k]}`)}`);
  return `[Unit]
Description=Claude cron ${spec(project)}/${name} (Engineering OS plan 021)

[Service]
Type=oneshot
WorkingDirectory=${spec(cwd)}
ExecStart=${quote(node, { exec: true })} ${quote(runner, { exec: true })} ${name}
${vars.join('\n')}${vars.length ? '\n' : ''}TimeoutStartSec=${TASK_LIMIT_MIN}min
Nice=10
`;
}

export function timerUnit({ name, project, cal }) {
  return `[Unit]
Description=Claude cron ${spec(project)}/${name} (Engineering OS plan 021)

[Timer]
${onCalendar(cal).map((c) => `OnCalendar=${c}`).join('\n')}
Persistent=true

[Install]
WantedBy=timers.target
`;
}

const must = (systemctl, args) => {
  const r = systemctl(args);
  if (r.status !== 0) throw new Error(`systemctl --user ${args.join(' ')} failed: ${(r.stderr || r.stdout).trim().slice(0, 300)}`);
  return r;
};

/** Writes the job's two units and (re)starts its timer, so a changed calendar applies at once. */
export function sync({ repo, name, cal, node, runner, cwd, env = process.env, systemctl = systemctlSync, unitDir = unitDirOf(env) }) {
  const unit = unitName(repo, name);
  const project = unit.slice(PREFIX.length, -(name.length + 1));
  fs.mkdirSync(unitDir, { recursive: true });
  fs.writeFileSync(path.join(unitDir, `${unit}.service`), serviceUnit({ name, project, node, runner, cwd, env }));
  fs.writeFileSync(path.join(unitDir, `${unit}.timer`), timerUnit({ name, project, cal }));
  must(systemctl, ['daemon-reload']);
  must(systemctl, ['enable', `${unit}.timer`]);
  must(systemctl, ['restart', `${unit}.timer`]);
  return { task: unit, cwd };
}

const unquote = (s) => s.replace(/\\(.)/g, '$1').replace(/\$\$/g, '$').replace(/%%/g, '%');
const utc = (v) => { const m = /^\w{3} (\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d) UTC$/.exec(String(v ?? '').trim()); return m ? new Date(`${m[1]}T${m[2]}Z`).toISOString() : null; };
const RUNNING = new Set(['active', 'activating', 'deactivating', 'reloading']);

/** Every eos-cron timer with its next and last start, state (in the Task Scheduler's words the cockpit reads), runner
 *  and working folder: the files say what runs, one `show` says its state. The last start is the service's: a persistent
 *  timer's LastTriggerUSec is also set when the timer first starts, with no start behind it. */
export function list({ systemctl = systemctlSync, unitDir = unitDirOf() } = {}) {
  let files = [];
  try { files = fs.readdirSync(unitDir).filter((f) => f.startsWith(PREFIX) && f.endsWith('.timer')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  if (!files.length) return [];
  const units = files.map((f) => f.slice(0, -'.timer'.length)).sort();
  const r = must(systemctl, ['show', '-p', 'Id,ActiveState,NextElapseUSecRealtime,ExecMainStatus,ExecMainStartTimestamp', ...units.flatMap((u) => [`${u}.timer`, `${u}.service`])]);
  const props = new Map();
  for (const block of r.stdout.split(/\r?\n\s*\r?\n/)) {
    const p = Object.fromEntries(block.split(/\r?\n/).map((l) => /^([A-Za-z]+)=(.*)$/.exec(l)).filter(Boolean).map((m) => [m[1], m[2]]));
    if (p.Id) props.set(p.Id, p);
  }
  return units.map((unit) => {
    let text = '';
    try { text = fs.readFileSync(path.join(unitDir, `${unit}.service`), 'utf8'); } catch { /* a timer without its service */ }
    const exec = /^ExecStart=(.*)$/m.exec(text)?.[1] ?? '';
    const runner = [...exec.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => unquote(m[1])).find((a) => a.endsWith('run.mjs')) ?? null;
    const dir = /^WorkingDirectory=(.*)$/m.exec(text)?.[1];
    const rest = unit.slice(PREFIX.length);
    const t = props.get(`${unit}.timer`) ?? {}, s = props.get(`${unit}.service`) ?? {};
    const started = utc(s.ExecMainStartTimestamp);
    const status = RUNNING.has(s.ActiveState) ? 'Running' : t.ActiveState === 'active' ? 'Ready' : 'Disabled';
    return {
      task: unit, project: rest.slice(0, rest.lastIndexOf('.')), job: rest.slice(rest.lastIndexOf('.') + 1),
      next: utc(t.NextElapseUSecRealtime), last: started, result: started && /^\d+$/.test(s.ExecMainStatus ?? '') ? Number(s.ExecMainStatus) : null,
      status, runner, cwd: dir ? dir.replace(/%%/g, '%') : null,
    };
  });
}

/** pause, resume, remove or run-now on one job's timer; a start already running is left to end, as on Windows. */
export function act({ action, repo, name, systemctl = systemctlSync, unitDir = unitDirOf() }) {
  const unit = unitName(repo, name);
  const files = [`${unit}.timer`, `${unit}.service`].map((f) => path.join(unitDir, f));
  if (!fs.existsSync(files[0])) throw new Error(`${unit} is not registered: run sync first`);
  if (action === 'pause') must(systemctl, ['disable', '--now', `${unit}.timer`]);
  else if (action === 'resume') must(systemctl, ['enable', '--now', `${unit}.timer`]);
  else if (action === 'run-now') must(systemctl, ['start', '--no-block', `${unit}.service`]);
  else if (action === 'remove') {
    must(systemctl, ['disable', '--now', `${unit}.timer`]);
    for (const f of files) fs.rmSync(f, { force: true });
    must(systemctl, ['daemon-reload']);
    systemctl(['reset-failed', `${unit}.service`]); // a failed last start is forgotten with its unit; none to forget is fine
  } else throw new Error(`unknown action ${action}`);
  return { task: unit };
}

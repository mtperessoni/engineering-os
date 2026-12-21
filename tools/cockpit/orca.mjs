// Plan 063 S2b: follow a session in Orca, the owner's development app, while the cockpit drives it. The cockpit asks
// Orca's CLI for a terminal tab in the session's workspace that prints the session's conversation (follow.mjs); the tab
// opens without taking the focus, and the cockpit stays the session's only writer. Without Orca, nothing here runs.
import { execFile as nodeExecFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FOLLOW = fileURLToPath(new URL('./follow.mjs', import.meta.url)).replace(/\\/g, '/');
const TITLE_MAX = 60;

// The CLI's name on the PATH elsewhere. Linux: `orca-ide`, never a bare `orca`, which there is normally the GNOME screen
// reader (/usr/bin/orca) and would start speech on the owner's machine.
const ON_PATH = { linux: 'orca-ide', darwin: 'orca' };

/** Orca's CLI: the one Orca exports to its terminals, else the one its Windows installer puts in place, else (Linux,
 *  macOS) its CLI on the PATH. */
export function findOrca({ env = process.env, exists = fs.existsSync, platform = process.platform } = {}) {
  if (env.ORCA_CLI_COMMAND && exists(env.ORCA_CLI_COMMAND)) return env.ORCA_CLI_COMMAND;
  if (platform === 'win32' && env.LOCALAPPDATA) {
    const exe = path.win32.join(env.LOCALAPPDATA, 'Programs', 'orca', 'resources', 'bin', 'orca.exe');
    if (exists(exe)) return exe;
  }
  if (ON_PATH[platform]) {
    for (const dir of String(env.PATH ?? '').split(':').filter(Boolean)) {
      const exe = path.posix.join(dir, ON_PATH[platform]);
      if (exists(exe)) return exe;
    }
  }
  return null;
}

/** The command the tab runs: plain words in double quotes, which PowerShell, cmd and bash read alike. */
export function followCommand({ base, id }) {
  // A shell would read a quote, a dollar or a backtick in Core's own path: refuse rather than run it (review 1).
  if (/["$`]/.test(FOLLOW)) throw new Error(`the cockpit's folder has a character a shell would read: ${FOLLOW}`);
  return `node "${FOLLOW}" "${base}" "${id}"`;
}

/** A title never starts with a dash, which Orca's CLI would read as an option (review 1). */
const titleOf = (t) => String(t ?? '').replace(/^[\s-]+/, '').slice(0, TITLE_MAX) || 'Cockpit session';

export function createOrca({ env = process.env, exists = fs.existsSync, execFile = nodeExecFile, timeoutMs = 20000 } = {}) {
  const bin = () => findOrca({ env, exists });
  /** One CLI call, hidden: its JSON answer, or the reason Orca gave. */
  const call = (args, what) => new Promise((resolve, reject) => {
    const exe = bin();
    if (!exe) return reject(new Error('Orca was not found on this machine'));
    execFile(exe, args, { windowsHide: true, timeout: timeoutMs }, (err, stdout) => {
      let r = null;
      try { r = JSON.parse(String(stdout ?? '')); } catch { /* the error below says why */ }
      if (r?.ok) return resolve(r.result ?? {});
      reject(new Error(`Orca did not ${what}: ${r?.error?.message ?? err?.message ?? 'no answer'}`));
    });
  });
  return {
    available: () => Boolean(bin()),
    /**
     * Plan 063 S6: a run's worktree made plain in Orca without taking the focus: named for its ticket and playbook,
     * marked unread so its sidebar shows it, and linked to its ticket (an https link only).
     */
    async show({ path: at, title, url = null }) {
      const where = `path:${String(at).replace(/\\/g, '/')}`;
      await call(['worktree', 'set', '--worktree', where, '--display-name', titleOf(title), '--unread', '--json'], 'name the worktree');
      if (/^https:\/\/[^\s"]+$/.test(String(url ?? ''))) await call(['reference', 'add', url, '--worktree', where, '--json'], 'link the ticket');
    },
    /** A tab in the Orca workspace that holds cwd, titled for the ticket, printing the session. Resolves to its handle. */
    follow({ cwd, id, title, base }) {
      const exe = bin();
      if (!exe) return Promise.reject(new Error('Orca was not found on this machine'));
      const name = titleOf(title);
      let command;
      try { command = followCommand({ base, id }); } catch (e) { return Promise.reject(e); }
      const args = ['terminal', 'create', '--worktree', `path:${String(cwd).replace(/\\/g, '/')}`, '--title', name, '--command', command, '--json'];
      return new Promise((resolve, reject) => {
        execFile(exe, args, { windowsHide: true, timeout: timeoutMs }, (err, stdout) => {
          let r = null;
          try { r = JSON.parse(String(stdout ?? '')); } catch { /* the error below says why */ }
          if (r?.ok) return resolve({ handle: r.result?.terminal?.handle ?? r.result?.handle ?? null });
          reject(new Error(`Orca did not open the tab: ${r?.error?.message ?? err?.message ?? 'no answer'}`));
        });
      });
    },
  };
}

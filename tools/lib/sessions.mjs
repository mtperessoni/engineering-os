// The live Claude Code sessions on this machine (plan 104 S5): read by housekeeping's prune (C4) and run-log's catch-up, so
// a live session's transcript or scratchpad is never treated as finished. Read only. Shipped with the team install (tools/lib).
import fs from 'node:fs';
import path from 'node:path';

const list = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }); } catch { return []; } };
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };

function sessionDirs(home, env) {
  const dirs = [];
  const cfg = env?.CLAUDE_CONFIG_DIR;
  if (cfg) {
    dirs.push(path.join(cfg, 'sessions'), path.join(cfg, 'home', 'sessions'));
    // Profiles sit side by side (<root>/<id>/home, or <root>/<id>): a live session of a sibling profile is read too (read only).
    const own = path.resolve(cfg);
    const profile = path.basename(own) === 'home' ? path.dirname(own) : own;
    const root = path.dirname(profile);
    for (const e of list(root)) {
      if (!e.isDirectory()) continue;
      const sib = path.join(root, e.name);
      if (sib === profile) continue;
      dirs.push(path.join(sib, 'sessions'), path.join(sib, 'home', 'sessions'));
    }
  }
  dirs.push(path.join(home, '.claude', 'sessions'), path.join(home, 'sessions'));
  return dirs;
}

/** The ids of the sessions whose process is alive, read from every registry folder; null when no .json session file is
 *  found anywhere or one cannot be read (a .key file alone is no registry: none provably gone). */
export function liveSessions(home, env = process.env) {
  const ids = new Set();
  let found = false;
  for (const dir of sessionDirs(home, env)) {
    for (const e of list(dir)) {
      if (!e.isFile() || !e.name.endsWith('.json')) continue;
      found = true;
      let s;
      try { s = JSON.parse(fs.readFileSync(path.join(dir, e.name), 'utf8')); } catch { return null; }
      const pid = Number(s?.pid ?? e.name.slice(0, -5));
      if (s?.sessionId && Number.isInteger(pid) && pid > 0 && alive(pid)) ids.add(String(s.sessionId));
    }
  }
  return found ? ids : null;
}

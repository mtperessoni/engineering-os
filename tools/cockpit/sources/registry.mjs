// The harness's live session registry (~/.claude/sessions) and whether a process is alive.
import path from 'node:path';
import { cached, filesIn } from './read.mjs';

export function readRegistry(dir, cache, skipped) {
  const out = [];
  for (const f of filesIn(dir, /^\d+\.json$/)) {
    const file = path.join(dir, f);
    const r = cached(cache, file, (t) => { const o = JSON.parse(t); if (!o || !o.sessionId) throw new Error('no sessionId'); return o; });
    if (r.err) { if (r.err !== 'missing') skipped.push({ file, error: r.err }); continue; }
    out.push(r.value);
  }
  return out;
}

/** Whether a process is alive (signal 0 checks without touching it). */
export function pidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
}

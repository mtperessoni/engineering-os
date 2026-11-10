// Plan 041 slice 5: the cockpit takes a session that is open in VS Code. One writer at a time (plan 038): the bridge
// closes its chat tab, which ends the extension's process; once the session is no longer open, the drive resumes it
// with -r and the owner's message, in the permission mode its transcript last recorded. A session at work in VS Code
// is never taken mid-turn, and nothing is resumed while it is still open.
import fs from 'node:fs';

/** The permission modes a resumed session may keep: only one the owner already chose there, and never bypassPermissions
 *  or dontAsk. Only the choices both installed claude builds accept (2.1.178 and 2.1.322; review 1: "manual" is new,
 *  "default" is old); any other mode means passing none, which is the CLI's default. */
export const MODES = new Set(['auto', 'acceptEdits', 'plan']);
const TAIL = 2 * 1024 * 1024; // the mode is on each user record: the end of the transcript holds the last one
const MODE = /"permissionMode":"([A-Za-z]+)"/g;

/** The last permission mode a transcript records, when it is an allowed one; null otherwise. */
export function permissionModeOf(file) {
  if (!file) return null;
  let text = '';
  try {
    const fd = fs.openSync(file, 'r');
    try {
      const size = fs.fstatSync(fd).size;
      const from = Math.max(0, size - TAIL);
      const buf = Buffer.alloc(size - from);
      fs.readSync(fd, buf, 0, buf.length, from);
      text = buf.toString('utf8');
    } finally { fs.closeSync(fd); }
  } catch { return null; }
  const last = [...text.matchAll(MODE)].at(-1)?.[1] ?? null;
  return last && MODES.has(last) ? last : null;
}

const WAIT_MS = 10000, STEP_MS = 500;

/** Take session `id` from VS Code. read(id): its record from a snapshot rebuilt now; check(s, text): what the resume
 *  would refuse (drive.check: the message, its folder, the account, claude), asked before the tab closes; release(s):
 *  the bridge closes its tab; handback(s, text, {mode}): the drive resumes it; taking: the sessions being taken now,
 *  one at a time each. Returns {job}, or {status, error} with nothing resumed. */
export async function takeback({ id, text, mode = null, read, check = () => {}, release, handback, taking = new Set(), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), waitMs = WAIT_MS, stepMs = STEP_MS }) {
  const no = (status, error) => ({ status, error });
  // Review 1 #3: a second click while the first waits would reopen its tab as the first resumes it: two writers.
  if (taking.has(id)) return no(409, 'the cockpit is already taking this session: wait a moment');
  taking.add(id);
  try { return await take(); } finally { taking.delete(id); }

  async function take() {
    const s = read(id);
    if (!s) return no(404, 'no such session');
    if (!String(text ?? '').trim()) return no(400, 'write a message first: it starts the session\'s next turn here');
    if (!s.live) return no(409, 'it is not open any more: resume it with a hand back');
    if (s.entrypoint !== 'claude-vscode') return no(409, 'it is not open in VS Code, so the cockpit cannot close its tab');
    if (s.status === 'busy') return no(409, 'it is working in VS Code: wait for its turn to end, or interrupt it there');
    // Review 1 #2: stopped on a permission or a question, its turn is not over: closing the tab would lose it.
    if (s.on_prompt) return no(409, 'it waits on a prompt in VS Code: answer it there first');
    try { check(s, text); } catch (e) { return no(409, e.message); } // review 1 #4: before its tab closes
    try { await release(s); } catch (e) { return no(409, `its VS Code tab was not closed: ${e.message}`); }
    return resume();
  }
  async function resume() {
    for (let waited = 0; ; waited += stepMs) {
      const now = read(id);
      if (now && !now.live) {
        try { return { job: handback(now, text, { mode }) }; } catch (e) { return no(409, e.message); }
      }
      if (waited >= waitMs) return no(409, 'its tab was closed, but the session is still open: close it in VS Code, then send again');
      await sleep(stepMs);
    }
  }
}

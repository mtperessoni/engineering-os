// The owner's mark of whose work a task is (plan 043 D6): <Vault>/projects/<project>/tickets/<subject>/owner.yaml. It
// wins over every source on the board (shared/ownership.mjs). The folder must already exist (subjectDirs): no path is
// ever made from the request, and nothing is created but the one file.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { OWNER_FILE, subjectDirs } from './sources/vault.mjs';
import { ROLES, WHO } from './shared/ownership.mjs';

const HEADER = '# Whose work this task is, as the owner marked it on the cockpit\'s board (plan 043). Wins over every source.\n';

/** Writes or clears a mark. body: { project, subject, who, role? } or { project, subject, clear: true }.
 *  Returns { ok: true } or { error, code }. */
export function writeOwnerMark({ vault, body, now = new Date() }) {
  const at = subjectDirs(vault).find((d) => d.project === String(body?.project ?? '') && d.subject === String(body?.subject ?? ''));
  if (!at) return { error: 'no such task folder', code: 404 };
  const file = path.join(at.dir, OWNER_FILE);
  if (body.clear === true) { fs.rmSync(file, { force: true }); return { ok: true }; }
  if (!WHO.includes(body.who)) return { error: `who must be one of ${WHO.join(', ')}`, code: 400 };
  if (body.role !== undefined && body.role !== null && !ROLES.includes(body.role)) return { error: `role must be one of ${ROLES.join(', ')}`, code: 400 };
  const lines = [`who: ${body.who}`, ...(body.role ? [`role: ${body.role}`] : []), `at: "${now.toISOString()}"`];
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, `${HEADER}${lines.join('\n')}\n`);
  try { fs.renameSync(tmp, file); } catch (e) { fs.rmSync(tmp, { force: true }); throw e; }
  return { ok: true };
}

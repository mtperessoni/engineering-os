// The owner's link of a subject to a ticket (plan 047 D6): <Vault>/projects/<project>/tickets/<subject>/link.yaml. It
// wins over every automatic join on the board (model.mjs). The folder must already exist (subjectDirs): no path is ever
// made from the request, and nothing is created but the one file. The pattern is plan 043's owner mark (owner-mark.mjs).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { LINK_FILE, LINK_KEY, subjectDirs } from './sources/vault.mjs';

const HEADER = '# The ticket this work belongs to, as the owner linked it on the cockpit (plan 047). Wins over every automatic join.\n';

/** Writes or clears a link. body: { project, subject, ticket } or { project, subject, clear: true }.
 *  Returns { ok: true } or { error, code }. */
export function writeLinkMark({ vault, body, now = new Date() }) {
  const at = subjectDirs(vault).find((d) => d.project === String(body?.project ?? '') && d.subject === String(body?.subject ?? ''));
  if (!at) return { error: 'no such task folder', code: 404 };
  const file = path.join(at.dir, LINK_FILE);
  if (body.clear === true) { fs.rmSync(file, { force: true }); return { ok: true }; }
  if (LINK_KEY.test(at.subject)) return { error: 'a ticket or a plan is its own task', code: 400 };
  const key = typeof body.ticket === 'string' ? body.ticket.trim() : '';
  if (!LINK_KEY.test(key)) return { error: 'ticket must be a ticket key (ABC-12) or a plan (plan-047)', code: 400 };
  const ticket = /^plan-/i.test(key) ? key.toLowerCase() : key.toUpperCase();
  if (ticket.toUpperCase() === at.subject.toUpperCase()) return { error: 'a subject cannot be linked to itself', code: 400 };
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, `${HEADER}ticket: ${ticket}\nat: "${now.toISOString()}"\n`);
  try { fs.renameSync(tmp, file); } catch (e) { fs.rmSync(tmp, { force: true }); throw e; }
  return { ok: true };
}

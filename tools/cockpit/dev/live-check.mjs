#!/usr/bin/env node
// Live check of the cockpit's way into VS Code (plan 025), with the owner: it uses the real bridge of an open window. Opens
// a new chat tab with a marked prompt and waits for the owner's Enter; then puts a second marked text in that session's
// box (the tab is already open, so this is the paste) and waits for Enter again. The session's transcript is the evidence:
// it holds what the owner sent. Not part of any suite. Leaves one chat tab open, which the owner closes.
//   node tools/cockpit/dev/live-check.mjs [<folder a window holds>]   default: this Core checkout
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createBridges } from '../bridges.mjs';

const WAIT_MS = 20 * 60000;
const folder = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, '..', '..', '..'));
const projects = path.join(os.homedir(), '.claude', 'projects');
const nonce = () => crypto.randomBytes(3).toString('hex');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A transcript line is the owner's own turn that starts with the mark. A tool's result is also a "user" line, so the
 *  session running this check, which printed the mark, is not evidence. */
export function isOwnerTurn(line, mark) {
  let e;
  try { e = JSON.parse(line); } catch { return false; }
  if (e?.type !== 'user' || e.isMeta || e.isSidechain) return false;
  const c = e.message?.content;
  const texts = typeof c === 'string' ? [c] : Array.isArray(c) ? c.filter((b) => b?.type === 'text').map((b) => b.text) : [];
  return texts.some((t) => String(t).trimStart().startsWith(mark));
}

/** The transcript that holds a mark in the owner's turn, from the files changed since the check started. */
function transcriptWith(mark, since) {
  for (const d of fs.readdirSync(projects)) {
    const dir = path.join(projects, d);
    let names = [];
    try { names = fs.readdirSync(dir).filter((f) => f.endsWith('.jsonl')); } catch { continue; }
    for (const f of names) {
      const file = path.join(dir, f);
      if (fs.statSync(file).mtimeMs < since) continue;
      const hit = fs.readFileSync(file, 'utf8').split('\n').some((l) => l.includes(mark) && isOwnerTurn(l, mark));
      if (hit) return { file, session: f.replace(/\.jsonl$/, '') };
    }
  }
  return null;
}
async function waitFor(mark, since) {
  const end = Date.now() + WAIT_MS;
  while (Date.now() < end) {
    const t = transcriptWith(mark, since);
    if (t) return t;
    await sleep(1000);
  }
  return null;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const bridges = createBridges();
  const win = bridges.windows().find((w) => w.folders.some((f) => path.resolve(f).toLowerCase() === folder.toLowerCase()));
  if (!win) { console.error(`FAIL no connected VS Code window holds ${folder}`); process.exit(1); }
  const since = Date.now() - 1000;
  const one = `COCKPIT-CHECK-${nonce()}`, two = `COCKPIT-CHECK-${nonce()}`;

  await bridges.start(win.id, `${one}: this is a test of the cockpit. Reply with the single word ok; use no tools.`);
  console.log(`STEP 1 a new tab holds ${one}: press Enter in it.`);
  const first = await waitFor(one, since);
  if (!first) { console.error(`FAIL ${one} never reached a transcript: not sent, or the box stayed empty.`); process.exit(1); }
  console.log(`PASS new tab: ${one} in ${first.file}`);

  await sleep(8000); // let its answer finish
  const composed = await bridges.compose({ id: first.session, live: true, entrypoint: 'claude-vscode', cwd: folder }, `${two}: second test. Reply with the single word ok; use no tools.`);
  console.log(`STEP 2 the same tab holds ${two} (${JSON.stringify(composed)}): press Enter in it.`);
  const second = await waitFor(two, since);
  if (!second) { console.error(`FAIL ${two} never reached a transcript: the paste did not land, or it was not sent.`); process.exit(1); }
  if (second.session !== first.session) { console.error(`FAIL ${two} went to another session: ${second.session}`); process.exit(1); }
  console.log(`PASS open tab: ${two} in the same session. You can close that tab.`);
}

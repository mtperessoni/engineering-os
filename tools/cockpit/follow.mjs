#!/usr/bin/env node
// Plan 063 S2b: print a session's conversation in a terminal, as the cockpit's live panel shows it, for an Orca tab
// (orca.mjs). Usage: node follow.mjs <cockpit url> <session id>. It reads the cockpit's /api/live and only reads; it
// ends by itself when the cockpit's run of the session ends, when the cockpit is gone, or after a quiet half hour.
import { pathToFileURL } from 'node:url';
import { safeId } from './shared/reply.mjs';
import { commandText } from './web/v2/live.js';

const EVERY_MS = 2000;
const QUIET_MS = 30 * 60 * 1000;
const MISSES = 5;
const ENDED = new Set(['ended', 'failed', 'stopped', 'vscode']);
const RUNNING = new Set(['working', 'idle', 'handing']);
// Control characters a transcript may hold (a terminal acts on escape sequences: titles, clipboard, links); not the
// newline or the tab.
const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g;

const two = (n) => String(n).padStart(2, '0');
const time = (at) => { const d = new Date(at ?? NaN); return Number.isNaN(d.getTime()) ? '     ' : `${two(d.getHours())}:${two(d.getMinutes())}`; }; // the machine's clock, as the page shows it
const indent = (text) => String(text ?? '').replace(CONTROL, '').trim().split(/\r?\n/).join('\n        ');

/** One live item as terminal lines (the panel's items, live.mjs). */
export function itemLine(i) {
  const at = time(i.at);
  if (i.kind === 'you') return `${at}  You: ${indent(commandText(i.text))}`;
  if (i.kind === 'text') return `${at}  ${indent(i.text)}`;
  if (i.kind === 'tool') return `${at}  > ${indent(`${i.name}${i.summary ? ` ${i.summary}` : ''}`)}`;
  if (i.kind === 'result') return i.ok ? null : `${at}  ! ${indent(i.text).slice(0, 300)}`;
  if (i.kind === 'interrupted') return `${at}  (interrupted)`;
  return null;
}

/** Follow until an end; get(url) answers {status, body} or throws, print(line) writes, sleep(ms) waits. */
export async function follow({ base, id, get, print, sleep, now = () => Date.now() }) {
  // An end counts only after this follower saw the cockpit run the session: an earlier run's job (ended, or handed to
  // VS Code) says nothing about the session now, which then ends on the quiet half hour.
  let from = null, misses = 0, quietSince = now(), driving = false;
  print(`Following session ${id} from the cockpit. Read-only: answer it in the cockpit.`);
  for (;;) {
    let live, job;
    try {
      // The job first: when it has ended, the read after it holds the run's last words.
      job = await get(`${base}/api/drive?id=${encodeURIComponent(id)}`);
      live = await get(`${base}/api/live?id=${encodeURIComponent(id)}${from === null ? '' : `&from=${from}`}`);
      misses = 0;
    } catch {
      misses += 1;
      if (misses >= MISSES) { print('The cockpit does not answer: stopped following.'); return 'gone'; }
      await sleep(EVERY_MS);
      continue;
    }
    const items = live.status === 200 ? live.body.items ?? [] : [];
    if (live.status === 200 && live.body.next != null) from = live.body.next;
    for (const i of items) { const line = itemLine(i); if (line) print(line); }
    if (items.length) quietSince = now();
    const state = job.status === 200 ? job.body.state : null;
    if (RUNNING.has(state)) driving = true;
    if (driving && ENDED.has(state)) { print(`The run ${state === 'vscode' ? 'went to VS Code' : state}: stopped following.`); return state; }
    if (now() - quietSince > QUIET_MS) { print('Nothing new for 30 minutes: stopped following.'); return 'quiet'; }
    await sleep(EVERY_MS);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [base, id] = process.argv.slice(2);
  if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(base ?? '') || !safeId(id)) {
    console.error('usage: node follow.mjs http://127.0.0.1:<port> <session id>');
    process.exit(2);
  }
  const get = async (url) => { const r = await fetch(url); return { status: r.status, body: await r.json().catch(() => ({})) }; };
  await follow({ base, id, get, print: (l) => console.log(l), sleep: (ms) => new Promise((r) => setTimeout(r, ms)) });
}

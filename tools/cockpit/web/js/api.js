// Detail fetchers: a session, a run, the analytics of a range; cached per snapshot version.
import { S } from './state.js';

/** A failed answer in words (plan 023 slice 2): a 404 from a known route means the running server predates this page. */
export const httpError = (status) => (status === 404 ? 'The cockpit server is older than this page: restart it (node tools/cockpit/serve.mjs) to see this.'
  : `The cockpit server answered ${status}; reload the page, and restart the server if it stays.`);

export async function detail(kind, id) {
  const m = kind === 'run' ? S.runs : S.sessions;
  if (m.has(id)) return m.get(id);
  const r = await fetch(`/api/${kind}?id=${encodeURIComponent(id)}`, { cache: 'no-store' });
  const v = r.ok ? await r.json() : null;
  m.set(id, v);
  return v;
}

/** A session's whole last message (plan 017), kept until the session says something new (`last` changes); null when
 *  its transcript has none or cannot be read. */
const messages = new Map();
export async function lastMessage(id, last) {
  const hit = messages.get(id);
  if (hit && hit.last === last) return hit.value;
  let value = null;
  try { const r = await fetch(`/api/message?id=${encodeURIComponent(id)}`, { cache: 'no-store' }); value = r.ok ? await r.json() : null; } catch { /* the snapshot text stays */ }
  messages.set(id, { last, value });
  return value;
}

/** What a new session can start from (plan 025): Core's playbooks and the VS Code windows connected now; { error } when
 *  the server could not answer. Read on every draw: a window can open or close at any time. */
export async function launchOptions() {
  try {
    const r = await fetch('/api/launch', { cache: 'no-store' });
    const v = await r.json().catch(() => ({ error: httpError(r.status) }));
    return r.ok ? v : { error: v.error ?? httpError(r.status) };
  } catch (e) { return { error: e.message }; }
}

/** The scheduled jobs (plan 021), read again after 30 s; { error } when the server could not read them. */
let cronsRead = { at: 0, value: null };
export async function cronJobs() {
  if (cronsRead.value && Date.now() - cronsRead.at < 30000) return cronsRead.value;
  let value;
  try {
    const r = await fetch('/api/crons', { cache: 'no-store' });
    const v = await r.json().catch(() => ({ error: httpError(r.status) }));
    value = r.ok ? v : { error: v.error ?? httpError(r.status) };
  } catch (e) { value = { error: e.message }; }
  cronsRead = { at: Date.now(), value };
  return value;
}

/** An answer read from the transcripts, slow the first time: the last one at once and a new one read behind it after 30 s,
 *  so a live update never holds the page; { error } when the server could not answer, asked again on the next draw.
 *  `.held()`: what is held now, or null, asking for it behind: for a page that must not wait for it. */
function keptRead(url) {
  let read = { at: 0, value: null };
  let reading = null;
  const get = async () => {
    if (read.value && Date.now() - read.at < 30000) return read.value;
    reading ??= (async () => {
      let value;
      try {
        const r = await fetch(url, { cache: 'no-store' });
        const v = await r.json().catch(() => ({ error: httpError(r.status) }));
        value = r.ok ? v : { error: v.error ?? httpError(r.status) };
      } catch (e) { value = { error: e.message }; }
      if (!value.error) read = { at: Date.now(), value };
      return value;
    })().finally(() => { reading = null; });
    return read.value ?? reading;
  };
  get.held = () => { get(); return read.value; };
  return get;
}
/** What each playbook cost (tools/cockpit/playbooks.mjs). */
export const playbookUsage = keptRead('/api/playbooks');
/** New tokens hour by hour (tools/cockpit/hours.mjs). */
export const tokenHours = keptRead('/api/hours');
/** Whether a tracker's reader is running; reading it lets the server start one when a list is old (plan 032). */
export const trackerState = keptRead('/api/tracker');

/** An answer the page never waits for: what is held now, or { loading: true }, and a read behind it at most every 30 s;
 *  the page draws again when the answer changed. { error } when the server could not answer. */
const heldAnswers = new Map();
function heldRead(url) {
  const held = heldAnswers.get(url) ?? { at: 0, value: null, text: '', reading: false };
  heldAnswers.set(url, held);
  if (!held.reading && Date.now() - held.at > 30000) {
    held.reading = true;
    (async () => {
      let value;
      try {
        const r = await fetch(url, { cache: 'no-store' });
        const v = await r.json().catch(() => ({ error: httpError(r.status) }));
        value = r.ok ? v : { error: v.error ?? httpError(r.status) };
      } catch (e) { value = { error: e.message }; }
      const { generated, ...same } = value;
      const text = JSON.stringify(same);
      held.at = Date.now(); held.reading = false;
      if (text !== held.text) { held.value = value; held.text = text; S.redraw?.(); }
    })();
  }
  return held.value ?? { loading: true };
}
/** What ran on a ticket, in time (tools/cockpit/consumers.mjs). */
export const ticketFlow = (project, subject) => heldRead(`/api/ticket-flow?project=${encodeURIComponent(project)}&subject=${encodeURIComponent(subject)}`);
/** What consumes most over a range, of every project or of one (tools/cockpit/consumers.mjs). */
export const consumers = (days, project = '') => heldRead(`/api/consumers?days=${days}${project ? `&project=${encodeURIComponent(project)}` : ''}`);

/** What of engineering-os the work used over a range (plan 010 slice 9); cached per snapshot version and range. */
export async function eosUsage(days) {
  const key = `${S.version}:${days}`;
  if (S.eos?.key === key) return S.eos.data;
  const r = await fetch(`/api/eos?days=${days}`, { cache: 'no-store' });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error ?? `engineering-os usage failed (${r.status})`);
  S.eos = { key, data };
  return data;
}

/** Read on request and kept for the page's life: a session's audit, a task's tokens (plan 010 slices 7-8). The entry
 *  is { loading: true } while it is read and { error } when it failed, so the card can say so. */
async function onRequest(map, key, url) {
  if (map.has(key) && !map.get(key).error) return map.get(key);
  map.set(key, { loading: true });
  try {
    const r = await fetch(url, { cache: 'no-store' });
    const v = await r.json().catch(() => ({ error: httpError(r.status) }));
    map.set(key, r.ok ? v : { error: v.error ?? httpError(r.status) });
  } catch (e) { map.set(key, { error: e.message }); }
  return map.get(key);
}
export const sessionAudit = (id) => onRequest(S.audits, id, `/api/audit?id=${encodeURIComponent(id)}`);
/** Everything one ticket cost (CKP-ANA-13); cached per snapshot version. Null when there is no such ticket; { error }
 *  when the server could not answer (not kept, so the next render asks again). */
const costs = { version: null, map: new Map() };
export async function taskCost(project, subject) {
  if (costs.version !== S.version) Object.assign(costs, { version: S.version, map: new Map() });
  const key = `${project}/${subject}`;
  if (costs.map.has(key)) return costs.map.get(key);
  try {
    const r = await fetch(`/api/task-cost?project=${encodeURIComponent(project)}&subject=${encodeURIComponent(subject)}`, { cache: 'no-store' });
    if (r.status === 404) { costs.map.set(key, null); return null; }
    const v = await r.json().catch(() => ({ error: httpError(r.status) }));
    if (!r.ok) return { error: v.error ?? httpError(r.status) };
    costs.map.set(key, v);
    return v;
  } catch (e) { return { error: e.message }; }
}
export const taskTokens = (key) => { const i = key.indexOf('/'); return onRequest(S.taskTok, key, `/api/task-tokens?project=${encodeURIComponent(key.slice(0, i))}&subject=${encodeURIComponent(key.slice(i + 1))}`); };

/** The analytics of a range, of every project or of one (CKP-ANA-12); kept per snapshot version, range and project.
 *  With `stale`, a page that only summarises them (a project's page) gets the last read at once and the new version
 *  is read behind it, so a slow read never holds the page; the next render shows it. */
export async function analytics(days, project = '', { stale = false } = {}) {
  const key = `${days}:${project}`;
  if (S.ana?.version !== S.version) S.ana = { version: S.version, data: new Map(), reading: new Map() };
  if (S.ana.data.has(key)) return S.ana.data.get(key);
  const cur = S.ana;
  if (!cur.reading.has(key)) {
    cur.reading.set(key, (async () => {
      const r = await fetch(`/api/analytics?days=${days}${project ? `&project=${encodeURIComponent(project)}` : ''}`, { cache: 'no-store' });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error ?? `analytics failed (${r.status})`);
      cur.data.set(key, data);
      S.anaLast.set(key, data);
      return data;
    })().finally(() => cur.reading.delete(key)));
  }
  const reading = cur.reading.get(key);
  if (stale && S.anaLast.has(key)) { reading.catch(() => {}); return S.anaLast.get(key); }
  return reading;
}

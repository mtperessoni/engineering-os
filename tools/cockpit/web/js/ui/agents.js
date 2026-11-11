// @ts-check
// The Agents tab (plan 049 slice 1): every agent on one screen. A row per session the cockpit drives (while Live shows it)
// and per other live session in VS Code: its task, its state, how long it has run, its cost or tokens, its last step and
// its signals. The rows keep the order they started in (plan 033: a list never reorders itself); a filter narrows them.
// The agents the cockpit drives can be picked and interrupted or stopped together; a VS Code session is read only here.
import { driveShown } from './drive.js';

/** The alerts that speak of an agent's own work (not of its run's records or its folders). */
export const SIGNALS = new Set(['ALR-STUCK', 'ALR-RED', 'ALR-AGENT', 'ALR-CONTEXT', 'ALR-WAITING', 'ALR-BUDGET']);
const OVER = new Set(['stopped', 'ended', 'failed']);
// The states of a job the cockpit itself runs or ran (ui/drive.js STATE); handing and vscode are VS Code's now.
const DRIVEN = new Set(['working', 'idle', ...OVER]);
export const FILTERS = ['all', 'needs', 'signal', 'working'];

let filter = 'all';
let note = '';
const chosen = new Set();

/** What the last bulk action did, in words, for the status line. */
export const agentsNote = () => note;
export const setAgentsNote = (text) => { note = String(text ?? ''); };

/** @typedef {{ id: string, driven: boolean, job: any, session: any, name: string, project: string|null, subject: string|null,
 *  cwd: string|null, state: 'needs'|'signal'|'working'|'idle'|'ended', started: string|null, ran: number|null, cost: number|null,
 *  tokens: number|null, last: string|null, signals: string[] }} AgentRow */

/** The rows of the fleet, oldest start first. jobs: the driven sessions (ui/drive.js); sessions and alerts: the snapshot's.
 *  @returns {AgentRow[]} */
export function agentRows({ jobs = [], sessions = [], alerts = [], now = Date.now() } = {}) {
  const record = new Map(sessions.map((s) => [s.id, s]));
  const mins = (t) => { const m = Date.parse(t ?? ''); return Number.isFinite(m) ? Math.max(0, Math.round((now - m) / 60000)) : null; };
  const signalsOf = (id) => [...new Set(alerts.filter((a) => a.session === id && SIGNALS.has(a.id)).map((a) => a.id))];
  // A job the cockpit runs, or ran a short while ago. One handed to VS Code (handing, vscode) is not driven here any more:
  // its live session is a VS Code row, read only; and a job long over hides no session (review 1).
  const here = jobs.filter((j) => DRIVEN.has(j.state) && driveShown(j, now));
  const mine = new Set(here.map((j) => j.id));
  /** @param {string} base @param {string[]} signals */
  const stateOf = (base, signals) => (base === 'working' && signals.length ? 'signal' : base === 'idle' && signals.length ? 'signal' : base);
  const driven = here.map((j) => {
    const s = record.get(j.id) ?? null;
    const signals = signalsOf(j.id);
    const base = OVER.has(j.state) ? 'ended' : j.state === 'idle' ? 'needs' : j.state === 'working' ? 'working' : 'idle';
    return { id: j.id, driven: true, job: j, session: s, name: j.title || s?.title || s?.name || `session ${String(j.id).slice(0, 8)}`,
      project: s?.project ?? null, subject: s?.subject ?? null, cwd: j.cwd ?? null, state: /** @type {any} */ (base === 'needs' || base === 'ended' ? base : stateOf(base, signals)),
      started: j.started ?? null, ran: mins(j.started), cost: j.cost_usd ?? null, tokens: null, last: j.state === 'working' ? (j.last_tool ?? null) : null, signals };
  });
  const others = sessions.filter((s) => s.live && !mine.has(s.id)).map((s) => {
    const signals = signalsOf(s.id);
    const base = s.status === 'busy' ? 'working' : s.waits ? 'needs' : 'idle';
    return { id: s.id, driven: false, job: null, session: s, name: s.title || s.name || `session ${String(s.id).slice(0, 8)}`, project: s.project ?? null,
      subject: s.subject ?? null, cwd: s.cwd ?? null, state: /** @type {any} */ (base === 'needs' ? base : stateOf(base, signals)), started: s.started ?? null,
      ran: mins(s.started), cost: null, tokens: s.tokens_new ?? s.tokens_total ?? null, last: s.status === 'busy' ? (s.activity?.now?.tool ?? null) : null, signals };
  });
  return [...driven, ...others].sort((a, b) => String(a.started ?? '').localeCompare(String(b.started ?? '')) || a.id.localeCompare(b.id));
}

/** How many agents there are, how many need the owner, have a signal or work; what the driven ones cost so far. */
export function agentsSummary(rows) {
  const n = (st) => rows.filter((r) => r.state === st).length;
  const cost = rows.reduce((sum, r) => sum + (r.driven && r.cost != null ? r.cost : 0), 0);
  return { total: rows.length, needs: n('needs'), signal: n('signal'), working: n('working'), cost: Math.round(cost * 100) / 100 };
}

export const agentFilter = () => filter;
export const setAgentFilter = (f) => { filter = FILTERS.includes(f) ? f : 'all'; };

/** Pick or unpick an agent for a bulk action. */
export const pickAgent = (id) => { if (chosen.has(id)) chosen.delete(id); else chosen.add(id); };
export const picked = () => chosen;

/** The picked agents a bulk action can reach: driven by the cockpit and not over. A pick that ended drops out. */
export function bulkTargets(rows) {
  const live = rows.filter((r) => r.driven && r.state !== 'ended');
  for (const id of [...chosen]) if (!live.some((r) => r.id === id)) chosen.delete(id);
  return live.filter((r) => chosen.has(r.id));
}

/** The agents a bulk action reaches: all of them for a stop, the ones at work for an interrupt (only they have a turn). */
export function bulkReach(kind, rows) {
  if (kind !== 'stop' && kind !== 'interrupt') throw new Error(`unknown bulk action: ${kind}`);
  return kind === 'interrupt' ? rows.filter((r) => r.job?.state === 'working') : rows;
}

/** Stop each agent, or interrupt each one at work: one request per agent; a failure is reported and stays picked, to
 *  retry; the others go on and are unpicked. */
export async function agentsBulk(kind, rows, { post }) {
  const reach = bulkReach(kind, rows);
  const failed = [];
  let done = 0;
  for (const r of reach) {
    try { await post(`/api/drive/${kind}`, { id: r.id }); done++; chosen.delete(r.id); } catch (e) { failed.push({ id: r.id, error: e instanceof Error ? e.message : String(e) }); }
  }
  return { done, failed };
}

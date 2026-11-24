// Plan 063 S6 (owner, 2026-11-24): whether a ticket is being worked on now, how, and where, for its card's spinner, its
// line and its place at the top of its column. A session on it (driven here, or open in VS Code, as runningByTicket
// finds it) and its newest run say it together: the run says the phase and whether it waits for the owner; the session
// says the folder; the run's worktree, once its playbook made one, says where the work is. Pure: v1 and v2 both use it.
// S7 (owner, 2026-11-24): a run left open and quiet past the board's horizon (settle.mjs BOARD) with nobody on it is
// history: no ring, no place at the top.
import { BOARD } from './settle.mjs';

/** The card's states, strongest sign first. */
export const RUN_STATES = /** @type {const} */ (['running', 'waiting', 'stopped']);
const WAITING = new Set(['waiting-human', 'waiting-review']);
/** A run still open: its worktree is still where the work is (a finished run's may be removed). */
export const LIVE = new Set(['active', ...WAITING, 'blocked']);
const up = (s) => String(s ?? '').toUpperCase();
const DAY = 86400000;
const ms = (t) => Date.parse(t ?? '') || 0;

/**
 * @param {{keys: string[], runs?: any[], agents: Map<string, any>, now?: number}} a keys: the ticket's ids (its key, its
 *   subject); runs: its runs; agents: runningByTicket's map
 * @returns {{state: 'running'|'waiting'|'stopped', playbook: string|null, phase: string|null, since: string|null,
 *   where: string|null, worktree: boolean, agent: string|null, subject: string|null}|null} subject: the open run's, which
 *   may be an alias of the card's key null when nobody works on it and no run is open
 */
export function runningOf({ keys, runs = [], agents, now = Date.now() }) {
  const agent = keys.map((k) => agents?.get(up(k))).find(Boolean) ?? null;
  const run = [...runs].sort((a, b) => ms(a.started) - ms(b.started)).at(-1) ?? null;
  const fresh = run && (agent || now - ms(run.updated ?? run.started) <= BOARD.horizonDays * DAY);
  const open = run && fresh && LIVE.has(run.status) ? run : null;
  if (!agent && !open) return null;
  const tree = (open?.repos ?? []).map((r) => r?.worktree).find(Boolean) ?? null;
  // A run in progress with no session on it is stopped (the cockpit's ALR-STALE): it never spins.
  const state = open && WAITING.has(open.status) ? 'waiting'
    : agent ? (agent.state === 'idle' ? 'waiting' : 'running')
      : 'stopped';
  return {
    state,
    playbook: agent?.playbook ?? open?.playbook ?? null,
    phase: open?.next ?? null,
    since: agent?.started ?? open?.started ?? null,
    where: tree ?? agent?.cwd ?? null,
    worktree: Boolean(tree),
    agent: agent?.id ?? null,
    subject: open?.subject ?? null,
  };
}

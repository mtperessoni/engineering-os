// Problems and improvements on Now (plan 033): the open alerts grouped by what to do about them, and what the playbooks'
// cost says could improve. The rules are the server's (alerts.mjs, playbooks.mjs); this file only groups, orders and words
// them, so it can never disagree with Alerts. Each has a number, a link and an action, and goes away with its cause.
import { plural, tok } from '../../../shared/format.mjs';
import { pbName } from '../derive.js';
import { html } from '../html.js';
import { card, empty, href } from './parts.js';

// The order is the order on the page within a severity, so a live update never shuffles them.
const WORDS = {
  'ALR-PROCESS': ['Runs with processes started and never stopped', 'Stop them by PID, or say why they stay.'],
  'ALR-LEDGER': ['Run records with a problem', 'Open the run and fix its record.'],
  'ALR-BUDGET': ['Runs past their stop limit', 'Close the run, or give it a new estimate.'],
  'ALR-STALE': ['Runs in progress with no session on them', 'Resume them or close them.'],
  'ALR-STUCK': ['Sessions with a background job with no news', 'Check the job; stop it if it is dead.'],
  'ALR-RED': ['Sessions whose last check was red', 'Fix the check, or say why it stays red.'],
  'ALR-AGENT': ['Sessions with a subagent that failed', 'Read what it left and rerun what is missing.'],
  'ALR-CONTEXT': ['Open sessions with a large context', 'Run /compact or start a fresh session at the next stop: every turn re-reads all of it.'],
  'ALR-WORKTREE': ['Runs with worktrees left on disk', 'Remove the ones no run needs.'],
  'ALR-CRON': ['Scheduled jobs whose last run failed', 'Open Crons, read the reason, then fix the access or the job.'],
  'ALR-QUOTA': ['5-hour usage near the last window that hit the limit', 'Hold back heavy sessions and subagents, or hand them off, until the window rolls over: the limit stops every project at once.'],
};
const ORDER = Object.keys(WORDS);
const SEVERITY = ['critical', 'high', 'medium', 'low'];
const HEAVY_FILES = 5000; // tokens: a playbook this heavy pays for loading all of it at once
const RECORDING_SHARE = 0.05; // of its calls
const RECORDING_MIN = 10;

/** What asks for something and is not already somewhere to act on: the queue holds what waits for the owner, and "near
 *  the stop point" is a warning, not a problem yet. Low alerts stay in Alerts. */
const counts = (a) => a.id !== 'ALR-WAITING' && a.severity !== 'low' && !(a.id === 'ALR-BUDGET' && a.severity !== 'critical');

function fromAlerts(snap) {
  const groups = new Map();
  for (const a of (snap.alerts ?? []).filter(counts)) { if (!groups.has(a.id)) groups.set(a.id, []); groups.get(a.id).push(a); }
  return [...groups.entries()].map(([id, list]) => {
    const sessions = [...new Set(list.map((a) => a.session).filter(Boolean))];
    const runs = [...new Set(list.map((a) => a.run).filter((r) => r && !list.some((a) => a.run === r && a.session)))];
    const cases = sessions.length + runs.length;
    const known = sessions.map((s) => snap.sessions?.find((x) => x.id === s)).filter(Boolean);
    return {
      kind: 'problem', id, severity: SEVERITY.find((s) => list.some((a) => a.severity === s)) ?? 'medium', count: cases || list.length,
      what: WORDS[id]?.[0] ?? list[0].title, action: WORDS[id]?.[1] ?? 'Open it to see what it needs.',
      tokens: known.length ? known.reduce((n, x) => n + (x.tokens_new ?? 0), 0) : null, tokens_word: 'new tokens',
      href: id === 'ALR-CRON' ? href.crons : cases === 1 ? (sessions.length ? href.session(sessions[0]) : href.run(runs[0])) : href.alerts,
    };
  }).sort((a, b) => SEVERITY.indexOf(a.severity) - SEVERITY.indexOf(b.severity) || ((ORDER.indexOf(a.id) + 1 || 99) - (ORDER.indexOf(b.id) + 1 || 99)) || a.id.localeCompare(b.id));
}

function fromPlaybooks(usage) {
  const out = [];
  for (const p of usage?.playbooks ?? []) {
    const to = `#/runs/${encodeURIComponent(p.name)}`;
    if (p.weight && !p.weight.declares_reads && p.weight.files_tokens >= HEAVY_FILES) out.push({ kind: 'improvement', id: `reads-${p.name}`, severity: 'low', count: p.runs_count, what: `${pbName(p.name)} loads ${tok(p.weight.files_tokens)} of files with no plan of when`, action: 'Give its SKILL.md a read table per phase (EFF-01), so a phase reads only its own file.', tokens: null, tokens_word: '', href: to });
    if (p.recording.calls >= RECORDING_MIN && p.recording.calls >= RECORDING_SHARE * p.calls) out.push({ kind: 'improvement', id: `records-${p.name}`, severity: 'low', count: p.recording.calls, what: `${pbName(p.name)}: ${plural(p.recording.calls, 'call')} only to record`, action: 'Put records on the command that does the work, with --batch (EFF-06).', tokens: p.recording.reread, tokens_word: 're-read tokens', href: to });
  }
  return out;
}

/** The list for a page snapshot; `usage`: the answer of GET /api/playbooks when there is one. Problems first, worst first. */
export const problemsOf = (snap, usage = null) => [...fromAlerts(snap), ...fromPlaybooks(usage)];

/** `reading`: the playbooks are not read yet, so an empty list cannot say all is well. */
export function problemsCard(list, { reading = false } = {}) {
  const rows = list.map((p) => html`<a class="prob ${p.severity}" href="${p.href}"><span class="prob-n">${p.count}</span><span class="prob-main"><span class="prob-what">${p.what}</span><span class="prob-do">${p.action}</span>${
    p.tokens != null ? html`<span class="prob-tok">${tok(p.tokens)} ${p.tokens_word}</span>` : ''}</span></a>`);
  return card('Problems and improvements', rows.length ? html`<div class="probs">${rows}</div>` : empty(reading ? 'No alert open; still reading the playbooks.' : 'Nothing wrong in sight.'), { flush: true, hint: 'what to do, worst first' });
}

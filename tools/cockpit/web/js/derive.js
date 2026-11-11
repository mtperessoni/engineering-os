// Page rules and sentences over the snapshot: what a session or a subject is doing, in words. No DOM.
import { html } from './html.js';
import { cut, dur, plural, sentence } from '../../shared/format.mjs';
import { ms } from '../../shared/time.mjs';
import { inboxOf } from '../../shared/inbox.mjs';
import { orchestrate } from '../../shared/orchestrate.mjs';
import { BOARD } from '../../shared/settle.mjs';
import { repositoriesOf } from '../../shared/tasks.mjs';
import { limitsOf } from '../../shared/topics.mjs';
import { CLOSED, PLAYBOOK, SKILL_VERB, STATUS, TOOL, table } from '../../shared/vocab.mjs';
import { ago, minsSince, secs } from './clock.js';
import { S, store } from './state.js';
import { link } from './ui/parts.js';

/** When the owner last marked Now as seen (per browser); 12 hours ago before the first look. */
export const lastSeenAt = () => Number(store.get('cockpit.lastSeen', Date.now() - 12 * 3600000));

/** The alerts that need a look: critical or high, about open work (a run not closed, a live session) or raised since
 *  the owner last looked. One rule for the rail's badge and Now's "Needs a look" (plan 015); the Alerts page lists all. */
export function alertsToLook(s, lastSeen) {
  const openWork = (a) => (a.run && s.runs.some((r) => r.id === a.run && !CLOSED.has(r.status))) || (a.session && s.sessions.some((x) => x.id === a.session && x.live));
  return s.alerts.filter((a) => (a.severity === 'critical' || a.severity === 'high') && (openWork(a) || ms(a.since) > lastSeen));
}

// A project by its real name (project.yaml `name`, read from the Vault at run time); its id is the short badge.
export const projName = (id) => S.snap?.projects?.find((p) => p.id === id)?.name ?? (id === '_unregistered' ? 'No project' : id === '_ambiguous'
  ? 'Ambiguous project' : id);

// A project's address is its main repository's folder (owner, 2026-11-09: no address says a/b/c); the id stays in the
// Vault and the run ids. An address by the id, from before, still resolves.
export const projSlug = (id) => S.snap?.projects?.find((p) => p.id === id)?.slug ?? id;
export const projOfSlug = (seg) => S.snap?.projects?.find((p) => p.slug === seg)?.id ?? seg;
/** A run id with its project segment as the address names it, either way. */
export const runAddr = (id, to = projSlug) => { const [p, ...rest] = String(id).split('/'); return rest.length ? [to(p), ...rest].join('/') : String(id); };

/** "fe · abc-client": a run's repository key with the name of its remote. */
export const repoName = (project, key) => { const r = S.snap?.projects?.find((p) => p.id === project)?.repos?.find((x) => x.key === key); return r && r.name !== key ? `${key} · ${r.name}` : key; };

// A session is named by what it works on (the harness's own /resume title), then by its terminal name.
export const sesName = (s) => s?.title || s?.name || (s?.id ? `session ${s.id.slice(0, 8)}` : '—');
// The code a session works on, read first (tools/hooks/session-title.mjs names a session "ABC-1: …"): the one its
// name starts with, else its ticket, plan or PR subject; never a branch or ad hoc bucket.
const CODED = /^([A-Z][A-Z0-9]{1,9}-\d{1,6}|plan-\d{3}|pr-[a-z0-9-]+-\d+)(?::\s*(.*))?$/;
const CODE_FROM = new Set(['ticket', 'plan', 'pr']);
/** @returns {{code: string|null, text: string}} */
export function sesParts(s) {
  const name = sesName(s);
  const m = CODED.exec(name);
  if (m) return { code: m[1], text: (m[2] ?? '').trim() };
  return { code: CODE_FROM.has(s?.subject_from) && s?.subject ? s.subject : null, text: name };
}
/** A session's name as markup: its code as a tag, then its words. */
export function sesLabel(s) {
  const { code, text } = sesParts(s);
  return code ? html`<span class="tag ses-code">${code}</span>${text ? ` ${text}` : ''}` : text;
}
export const termName = (s) => (s?.name ? `${s.entrypoint === 'claude-vscode' ? 'VS Code' : 'terminal'} ${s.name}` : s?.id ? `session ${s.id.slice(0, 8)}` : '');

/** The run a session works on, as words: "Bug fix r1 · Diagnose" (confirmed links first). */
export function sessionRun(s) {
  const l = [...(s.runs ?? [])].sort((a, b) => (a.link === 'confirmed' ? -1 : 1) - (b.link === 'confirmed' ? -1 : 1))[0];
  const r = l && S.snap.runs.find((x) => x.id === l.run);
  if (!r) return null;
  return { run: r, link: l.link, text: `${pbName(r.playbook) || 'run'} ${/-(r\d+)$/.exec(r.folder)?.[1] ?? ''}${currentLane(r) ? ` · ${
    currentLane(r).title}` : ''}` };
}

/** What an idle session wants from the owner: its open question, else the start of its last message. */
/** What a session expects from the owner, in one line: its question, the decision it wants, or that it finished. */
export function sessionAsks(s, n = 200) {
  if (s.on_prompt) return 'Stopped on a prompt in its tab (a permission or a question): answer it there';
  const a = s.ask;
  // Plan 029: what it declared, then the facts; a question still comes first.
  if (a?.kind !== 'question' && a?.kind !== 'decision' && !s.asking?.length) {
    if (s.conclusion?.value === 'failed') return `Ended failed${s.conclusion.title ? `: ${cut(s.conclusion.title, n)}` : ''}`;
    if (s.conclusion?.value === 'pending') return `Stopped with work left${s.conclusion.left ? `: ${cut(s.conclusion.left, n)}` : ''}`;
    if (s.background?.length) return `Waiting on its background job${s.background[0].desc ? `: ${cut(s.background[0].desc, n)}` : ''}`;
    if (s.interrupted) return `You interrupted it${sentence(a?.summary) ? `. It last said: ${cut(a.summary, n)}` : ''}`;
  }
  if (!a) return s.asking?.length ? `Asks you: ${cut(s.asking.join(' · '), n)}` : '';
  if (a.kind === 'question') return `Asks you: ${cut(a.questions.join(' · '), n)}`;
  if (a.kind === 'decision') return `Wants your decision${a.options.length ? ` on ${a.options.length} items` : ''}${a.questions.length ? `: ${
    cut(a.questions.at(-1), n)}` : ''}`;
  const finished = s.conclusion?.value === 'done' || s.closed;
  return `${waitsForYou(s) ? 'Finished, waiting for your next instruction' : finished ? 'Finished' : 'Stopped without saying whether it finished'}${sentence(a.summary) ? `: ${cut(a.summary, n)}` : ''}`;
}
export const capital = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);

/** What a session did, in one or two plain sentences: what it delivered, then how the tests ended. */
export function storyOf(x) {
  const r = x.ran;
  if (!r) return '';
  const done = [...new Set(r.skills.filter((k) => k.ok && SKILL_VERB[k.name]).map((k) => SKILL_VERB[k.name]))];
  if (r.prs && !done.includes('PR opened')) done.push('PR opened');
  if (r.commits) done.push(html`${plural(r.commits, 'commit')}${r.pushes ? ' pushed' : ' (not pushed)'}`);
  const failed = r.skills.filter((k) => k.error && SKILL_VERB[k.name]).map((k) => SKILL_VERB[k.name]);
  const n = r.checks.green + r.checks.red;
  const tests = n ? `Tests ${r.checks.last === 'red' ? 'failing' : 'passing'} at the end${r.checks.red ? ` (${r.checks.green} of ${n} runs green)` : ''}.` : '';
  const parts = [];
  if (done.length) parts.push(`${capital(done.join(', '))}.`);
  if (failed.length) parts.push(`Failed: ${failed.join(', ')}.`);
  if (r.agents.error) parts.push(`${capital(plural(r.agents.error, 'subagent'))} failed.`);
  if (tests) parts.push(tests);
  if (!parts.length) return x.live ? '' : 'Short session: no tests, commits or PR recorded.';
  return parts.join(' ');
}

/** A task's rows: the ticket and the branch subjects that name it (plan 013 D1); its sessions, runs and totals over all. */
export const taskRows = (row) => [row,
  ...(row.aliases ?? []).map((a) => S.snap.subjects.find((x) => x.project === row.project && x.subject === a)).filter(Boolean)];
// Plan 028: and the sessions a run of the task names, filed under another subject.
// Plan 047 D8: and the sessions that count on one of its rows by a note stamped there.
export const taskSessions = (row) => { const rows = taskRows(row); const keys = new Set(rows.map((r) => r.subject)); const counted = new Set(rows.flatMap((r) => r.sessions ?? [])); const linked = new Set(row.linked_sessions ?? []); return S.snap.sessions.filter((x) => linked.has(x.id) || (x.project === row.project && (keys.has(x.subject) || counted.has(x.id)) && x.relation !== 'mentioned')); };
export const taskRuns = (row) => taskRows(row).flatMap(runsOf);
/** The runs that say they are in progress with nobody on them (alerts.mjs says what that means). */
export const staleRunIds = () => new Set((S.snap.alerts ?? []).filter((a) => a.id === 'ALR-STALE').map((a) => a.run));
/** The run that speaks for a task: the newest, whichever of its subjects holds it. */
export const newestRun = (runs) => [...runs].sort((a, b) => (ms(a.started) || 0) - (ms(b.started) || 0)).at(-1);
export const taskTotals = (row) => ({ ...taskRows(row).reduce((t, r) => ({ live: t.live + r.live,
  commits: t.commits + r.commits, alerts: t.alerts + r.alerts, active: t.active + r.active_min, tokens: t.tokens + (r.tokens_split ? r.tokens_new : r.tokens),
    split: t.split && r.tokens_split }), { live: 0, commits: 0, alerts: 0, active: 0, tokens: 0, split: true }),
  // A session counts once, though it may be on two of the task's rows (plan 047 D8).
  sessions: new Set(taskRows(row).flatMap((r) => r.sessions)).size });

/** The newest session's headline, for a card. */
export const lastHeadline = (row) => sessionsOnTask(row).sort((a, b) => ms(b.started) - ms(a.started))[0]?.story?.headline ?? null;
export const pbName = (p) => PLAYBOOK[p] ?? p ?? '';
export const toolText = (t) => { t = String(t ?? ''); return TOOL[t] ?? (t.startsWith('mcp__') ? `calling ${t.split('__')[1]}` : `using ${t}`); };

export const subjectTitle = (row) => {
  const subject = row?.subject ?? '';
  const adhoc = /^adhoc-.*?(\d{4}-\d{2}-\d{2})$/.exec(subject);
  const pr = /^pr-(.+)-(\d+)$/.exec(subject);
  const branch = /^WIP-(.+)$/.exec(subject);
  return row?.title ?? (adhoc ? `Ad hoc work, ${adhoc[1]}` : pr ? `PR #${pr[2]} in ${pr[1]}` : branch ? `Branch ${branch[1]}` : subject || 'unfiled work');
};

/**
 * "Open in VS Code" for a live VS Code session (CKP-SES-01): the model's links (`open`) bring forward the window that
 * holds the session's folder, then the session's tab. Navigation only: the cockpit never starts, steers or messages
 * a session (PRD §10). A plain button, never inside a link, so the row link and the button stay separate controls.
 */
export const folderName = (cwd) => String(cwd ?? '').split(/[\\/]/).filter(Boolean).at(-1) ?? '';
export const sessionState = (s) => (s.live ? (s.status === 'idle' && minsSince(s.status_since) > (S.snap?.limits?.dormantHours ?? 12) * 60 ? 'dormant'
  : s.status) : 'ended');
/** It waits for the owner now: the model's `waits` (progress.mjs sessionWaits: it asks, its run waits at a gate, or its
 *  slice stopped partly done). An idle session that only reported does not; an older snapshot falls back to idle. */
export const waitsForYou = (s) => (typeof s.waits === 'boolean' ? s.waits : sessionState(s) === 'idle');

/** One sentence for what a session is doing. */
export function sessionSays(s) {
  const st = sessionState(s);
  if (st === 'busy') return s.activity?.now ? `Working: ${toolText(s.activity.now.tool)} for ${secs(s.activity.now.since)}` : 'Working: thinking';
  if (st === 'idle' && s.on_prompt) return `Stopped on a prompt in its tab ${ago(s.status_since)}, waiting for you`;
  if (st === 'idle' && s.background?.length) return `Waiting on its background job since ${ago(s.background[0].since)}`;
  if (st === 'idle') return `Stopped ${ago(s.status_since)}${waitsForYou(s) ? ', waiting for your reply' : s.conclusion?.value === 'done' || s.closed ? ', finished' : s.conclusion?.value === 'pending' ? ', with work left' : ', no conclusion'}`;
  if (st === 'dormant') return `Quiet for ${dur(minsSince(s.status_since))}`;
  return `Finished ${ago(s.ended ?? s.last)}`;
}

/** One sentence for where a run stands. */
export function runSays(r) {
  if (!r) return '';
  const phase = currentLane(r)?.title;
  if (r.legacy) return 'An old-format run (no ledger), shown as files only';
  if (r.waiting) return `Waiting for your answer${r.waiting.sheet ? ` on ${r.waiting.sheet}` : ''} at ${r.waiting.gate ?? r.next} for ${
    dur(minsSince(r.waiting.since ?? r.updated))}`;
  if (r.status === 'active') return `In progress${phase ? `: ${phase}` : ''}${r.next ? `, next step ${r.next}` : ''}`;
  if (r.status === 'blocked') return r.next ? `Blocked at ${r.next}` : 'Blocked';
  if (r.status === 'done') return `Done ${ago(r.updated)}`;
  if (r.status === 'partial') return `Ended partly done ${ago(r.updated)}`;
  return html`${STATUS[r.status]?.[2] ?? r.status} ${ago(r.updated)}`;
}

export function currentLane(r) {
  if (!r || r.legacy || !r.timeline?.lanes?.length) return null;
  const key = r.timeline.marks.at(-1)?.lane;
  return r.timeline.lanes.find((l) => l.key === key) ?? r.timeline.lanes[0];
}

// The sessions that worked on a subject; those that only mentioned it are row.mentioned, apart.
export const sessionsOf = (row) => S.snap.sessions.filter((x) => x.project === row.project && x.subject === row.subject && x.relation !== 'mentioned');
export const runsOf = (row) => row.runs.map((id) => S.snap.runs.find((r) => r.id === id)).filter(Boolean);

/** Board column of a subject (plan 013 D4, from the model's task state): working, needs, stalled (quiet, no result
 *  yet), finished, older (history: quiet for horizonDays). A snapshot without a state falls back to activity. */
export const COLUMN_LANE = table({ running: 'working', waiting: 'needs', stalled: 'stalled', finished: 'finished', history: 'older' });

export function laneOfRow(row) {
  if (row.state?.column) return COLUMN_LANE[row.state.column] ?? 'stalled';
  const ss = sessionsOf(row);
  if (ss.some((x) => x.status === 'busy')) return 'working';
  const run = runsOf(row).at(-1);
  if (run?.waiting || ss.some((x) => sessionState(x) === 'idle' && waitsForYou(x))) return 'needs';
  return minsSince(row.last) < BOARD.horizonDays * 1440 ? 'stalled' : 'older';
}

/** The sessions on the task now: one whose run finished has moved on, though the task's page still lists it (plan 028). */
export function sessionsOnTask(row) {
  const live = new Set(row.linked_live ?? []);
  const off = new Set((row.linked_sessions ?? []).filter((id) => !live.has(id)));
  return taskSessions(row).filter((x) => !off.has(x.id));
}

/** The repositories a task touched (plan 027 D8, shared/tasks.mjs). */
export const rowRepos = (row) => repositoriesOf({ repos: S.snap.projects.find((p) => p.id === row.project)?.repos ?? [], id: row.subject, runs: taskRuns(row), prs: taskRows(row).flatMap((r) => r.remote?.prs ?? []), sessions: sessionsOnTask(row) });

export function rowSays(row) {
  const ss = sessionsOnTask(row); // the ticket's and its branch aliases' (plan 013 D1)
  const busy = ss.find((x) => x.status === 'busy');
  if (busy) return `${sesName(busy)}: ${sessionSays(busy).replace(/^Working: /, '')}`;
  const run = newestRun(taskRuns(row));
  if (run && !run.legacy && !['done', 'partial', 'abandoned'].includes(run.status)) return `${pbName(run.playbook)} · ${runSays(run)}`;
  const idle = ss.find((x) => sessionState(x) === 'idle' && waitsForYou(x));
  if (idle) return `${sesName(idle)} waits for your reply (${dur(minsSince(idle.status_since))})`;
  const headline = lastHeadline(row);
  if (headline) return `Last: ${headline}`;
  const note = row.notes.at(-1);
  if (note) return `Last outcome: ${STATUS[note.result]?.[2] ?? note.result}${note.left ? `; left: ${note.left}` : ''}`;
  if (run) return `${pbName(run.playbook)} · ${runSays(run)}`;
  return `Last activity ${ago(row.last)}`;
}

// --- Recent only (owner request, 2026-11-08): on by default; off shows everything, as before. -----------------------

/** Now's orchestration (plan 016) under the "Recent only" switch: open sessions active, and sessions ended, within
 *  recentHours, and no topic the owner resolved since its last activity (shared/orchestrate.mjs isResolved). */
const nowOpts = (now) => ({ now, seen: S.seenMarks, resolved: S.resolved, recentHours: S.recent ? limitsOf(S.snap).recentHours : null });
export const nowOrchestration = (now = Date.now()) => orchestrate(S.snap, nowOpts(now));

/** The inbox (plan 023) over the same switches as Now: the one count of the rail, Now's header and the tab title. */
export const nowInbox = (now = Date.now()) => inboxOf(S.snap, nowOpts(now));

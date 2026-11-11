// What a ticket's records answer (plan 032), for the overview of its page (ui/overview.js): where it stands on the board,
// what was asked and what is left, all in the record's own words; then one time axis and one square per criterion. No block
// draws without data, and what nobody recorded says so: never a guess.
import { cut } from '../../../shared/format.mjs';
import { flowColumn } from '../../../shared/stages.mjs';
import { workedOn } from '../../../shared/tasks.mjs';
import { ms } from '../../../shared/time.mjs';
import { FLOW_WORDS, PR_WORDS, STATUS, leftOf } from '../../../shared/vocab.mjs';
import { newestRun, sesName, taskRows, taskRuns, taskSessions } from '../derive.js';
import { html } from '../html.js';
import { card } from './parts.js';
import { whenOf } from './task.js';

export const span = (from, to) => {
  const h = (to - from) / 3600000;
  return h >= 48 ? `${Math.round(h / 24)} days` : h >= 1 ? `${Math.round(h)} h` : `${Math.max(1, Math.round(h * 60))} min`;
};
export const notesOf = (row) => taskRows(row).flatMap((r) => r.notes ?? []).sort((a, b) => ms(a.ts) - ms(b.ts));
/** The newest run that holds this field. */
const newestWith = (row, field) => newestRun(taskRuns(row).filter((r) => r[field]));
/** The task its source lists for this row, by the board's join: any alias, a ticket key across projects, a plan only in its own. */
export function listed(row, sources = []) {
  const keys = new Set([row.subject, ...(Array.isArray(row.aliases) ? row.aliases : [])].map((k) => String(k).toUpperCase()));
  const own = sources.find((x) => x.project === row.project);
  const pool = row.kind === 'plan' ? [own] : [own, ...sources.filter((x) => x !== own)];
  for (const s of pool) { const task = s?.tasks.find((t) => keys.has(String(t.id).toUpperCase())); if (task) return { task, source: s.source }; }
  return { task: null, source: own?.source ?? null };
}
/** The same column as its card on the board. */
export const columnOf = (row, sources) => { const { task } = listed(row, sources); return flowColumn({ stage: row.stage, outcome: row.outcome, category: task?.category ?? null, status: task?.status ?? null, worked: workedOn(row) }).column; };

export const counts = (rows) => rows.reduce((m, r) => ({ ...m, [r.status]: (m[r.status] ?? 0) + 1 }), {});
export const criteriaOfRow = (row) => newestRun(taskRuns(row).filter((r) => r.criteria?.length))?.criteria ?? null;
/** What the ticket itself asked; a matrix with no such row counts all it has. */
export const askedOf = (rows) => { const asked = rows.filter((r) => r.kind === 'ticket'); return asked.length ? asked : rows; };
/** When work began, by the first thing anyone recorded: a pull request can be older than the sessions that were logged. */
export function firstWork(row) {
  const times = [...taskSessions(row).map((x) => x.started), ...taskRuns(row).map((r) => r.started), ...notesOf(row).map((n) => n.ts), row.stage?.pr?.created].map(ms).filter(Boolean);
  return times.length ? Math.min(...times) : null;
}

/** What is left, newest record first: { items, source, none }. `none`: its last record leaves nothing open. */
export function pendingOf(row, sources) {
  const notes = notesOf(row);
  const last = notes.at(-1);
  const pr = row.stage?.pr;
  const live = pr && (pr.state === 'open' || pr.state === 'draft');
  const run = newestWith(row, 'said');
  const said = run?.said;
  const left = last ? leftOf(last) : null;
  const fromNote = left ? left.split(';').map((x) => x.trim()).filter(Boolean) : [];
  // The newest record speaks: a report older than the last note has been answered by it.
  const runSpeaks = run && (!last || ms(run.updated) > ms(last.ts));
  const fromRun = fromNote.length || !runSpeaks ? [] : [...(said?.not_done ?? []), ...(said?.next ?? [])];
  const fromPr = live && pr.review === 'changes_requested' ? [`Answer the changes requested on PR #${pr.number}`] : live && pr.review === 'approved' ? [`Merge PR #${pr.number}`] : [];
  const items = [...fromNote, ...fromRun, ...fromPr];
  const column = columnOf(row, sources);
  const saidNone = Boolean(last?.left) && !left;
  const source = [fromNote.length ? 'last note' : '', fromRun.length ? 'run report' : '', fromPr.length ? 'code host' : ''].filter(Boolean).join(' · ');
  if (!items.length) {
    const none = saidNone || Boolean(column === 'done' && (last ? last.result === 'ok' : said));
    return { items, none, source: none ? (last ? 'last note' : 'run report') : 'no record' };
  }
  return { items, none: false, source };
}

const CLS = { ok: 'ok', done: 'ok', partial: 'partial', fail: 'fail', failed: 'fail', abandoned: 'quiet', active: 'busy', blocked: 'fail' };
const statusClass = (s) => CLS[s] ?? STATUS[s]?.[0] ?? 'quiet';

/** Everything that happened on one time axis: a lane per kind of event, only those with data. */
export function lanes(row, { width = 780 } = {}) {
  const sessions = taskSessions(row).filter((x) => ms(x.started)).sort((a, b) => ms(a.started) - ms(b.started));
  const runs = taskRuns(row).filter((r) => ms(r.started));
  const prs = taskRows(row).flatMap((r) => r.remote?.prs ?? []).filter((p) => ms(p.created));
  const notes = notesOf(row).filter((n) => ms(n.ts));
  const commits = sessions.flatMap((x) => x.commits ?? []).filter((c) => ms(c.ts));
  const now = Date.now();
  const times = [...sessions.flatMap((x) => [ms(x.started), ms(x.last)]), ...runs.flatMap((r) => [ms(r.started), ms(r.updated)]), ...prs.flatMap((p) => [ms(p.created), ms(p.merged), ms(p.closed)]), ...notes.map((n) => ms(n.ts)), ...commits.map((c) => ms(c.ts))].filter(Boolean);
  if (times.length < 2) return '';
  const last = Math.max(...times, prs.some((p) => p.state === 'open' || p.state === 'draft') ? now : 0);
  const first = Math.min(...times);
  const pad = Math.max((last - first) * 0.02, 600000);
  const [t0, t1, L, R] = [first - pad, last + pad, 92, 8];
  const X = (t) => L + ((ms(t) || t) - t0) / (t1 - t0) * (width - L - R);
  const out = [];
  let y = 22;
  const lane = (label, h, draw) => { out.push(html`<text class="lane-l" x="0" y="${y + 14}">${label}</text>`, draw(y)); y += h + 12; };
  const pr = row.stage?.pr;
  const opened = ms(pr?.created) || null;
  lane('Flow', 20, (at) => {
    const ended = ms(pr?.merged) || ms(pr?.closed) || last;
    const a = X(firstWork(row) ?? first);
    const b = opened ? X(opened) : X(ended);
    return html`<rect class="lane-doing" x="${a}" y="${at}" width="${Math.max(b - a, 2)}" height="20" rx="4"><title>${FLOW_WORDS.doing[0]}</title></rect>${b - a > 72 ? html`<text class="lane-t" x="${a + 6}" y="${at + 14}">${FLOW_WORDS.doing[0]}</text>` : ''}${
      opened ? html`<rect class="lane-review" x="${X(opened)}" y="${at}" width="${Math.max(X(ended) - X(opened), 2)}" height="20" rx="4"><title>${FLOW_WORDS.review[0]}</title></rect>${X(ended) - X(opened) > 72 ? html`<text class="lane-t" x="${X(opened) + 6}" y="${at + 14}">${FLOW_WORDS.review[0]}</text>` : ''}` : ''}`;
  });
  if (sessions.length) {
    const placed = [];
    const bars = sessions.map((x) => {
      const a = X(x.started);
      const b = Math.max(X(x.live ? now : x.last), a + 5);
      let n = 0;
      while (n < 5 && placed.some((p) => p.n === n && a < p.b + 3 && b > p.a - 3)) n += 1;
      placed.push({ n, a, b });
      return { x, a, b, n };
    });
    const rows = Math.max(...bars.map((b) => b.n)) + 1;
    lane('Sessions', rows * 24 - 4, (at) => bars.map(({ x, a, b, n }) => html`<g class="lane-s${x.live ? ' live' : ''}"><title>${sesName(x)} · ${whenOf(x.started)} to ${whenOf(x.last)}</title><rect x="${a}" y="${at + n * 24}" width="${b - a}" height="20" rx="4"></rect>${b - a > 70 ? html`<text class="lane-t" x="${a + 6}" y="${at + n * 24 + 14}">${cut(sesName(x), Math.floor((b - a) / 6.6))}</text>` : ''}</g>`));
  }
  if (commits.length) lane('Commits', 18, (at) => commits.map((c) => html`<rect class="lane-c" x="${X(c.ts) - 1.5}" y="${at}" width="3" height="18" rx="1"><title>${whenOf(c.ts)}${c.sha ? ` · ${String(c.sha).slice(0, 9)}` : ''}${c.subject ? ` · ${c.subject}` : ''}</title></rect>`));
  if (runs.length) {
    y += 8; // room for the run's label above its bar
    lane('Test runs', 20, (at) => runs.map((r) => { const a = X(r.started); const b = Math.max(X(r.updated), a + 7); return html`<g class="lane-r ${statusClass(r.status)}"><title>${r.folder ?? r.run} · ${r.status}</title><rect x="${a}" y="${at}" width="${b - a}" height="20" rx="4"></rect><text class="lane-t" x="${(a + b) / 2}" y="${at - 3}" text-anchor="middle">${r.run ?? ''}</text></g>`; }));
  }
  if (prs.length) lane('Pull request', prs.length * 24 - 4, (at) => prs.map((p, i) => { const a = X(p.created); const end = ms(p.merged) || ms(p.closed) || now; const b = Math.max(X(end), a + 5); const live = p.state === 'open' || p.state === 'draft'; return html`<g class="lane-p ${p.state}${p.review === 'changes_requested' && live ? ' changes' : ''}"><title>${p.title ?? ''} · ${p.state}</title><rect x="${a}" y="${at + i * 24}" width="${b - a}" height="20" rx="4"></rect><text class="lane-t" x="${b - a > 180 ? a + 6 : Math.max(L, a - 4)}" y="${at + i * 24 + 14}" ${b - a > 180 ? '' : html`text-anchor="${a > 200 ? 'end' : 'start'}"`}>#${p.number}${live ? ` · CI ${p.ci} · ${PR_WORDS[p.review]?.[1] ?? p.review}` : ` · ${p.state}`}</text></g>`; }));
  if (notes.length) lane('Notes', 30, (at) => notes.map((n, i) => { const x = X(n.ts); const c = at + (i % 2) * 15; return html`<g class="lane-n ${statusClass(n.result)}"><title>${whenOf(n.ts)} · ${n.result ?? ''} · ${n.title ?? ''}</title><rect x="${x - 6}" y="${c}" width="12" height="12" rx="2" transform="rotate(45 ${x} ${c + 6})"></rect></g>`; }));
  const days = [];
  const d = new Date(t0); d.setHours(24, 0, 0, 0);
  for (let t = d.getTime(); t < t1 && days.length < 60; t += 86400000) days.push(t);
  const every = Math.max(1, Math.ceil(days.length / 10));
  const grid = days.filter((_, i) => i % every === 0).map((t) => html`<g class="lane-g"><line x1="${X(t)}" x2="${X(t)}" y1="12" y2="${y}"></line><text x="${X(t) + 4}" y="10">${new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</text></g>`);
  return html`<div class="lanes-wrap"><svg class="lanes" viewBox="0 0 ${width} ${y + 4}" role="img" aria-label="What happened on this task, over time">${grid}${out}</svg></div>`;
}

const groupOf = (id) => /^AC-(\d+)/.exec(id)?.[1] ?? '·';

/** One square per criterion, by group: its colour says its status, an outline that the run derived it. */
export function criteriaCard(row) {
  const rows = criteriaOfRow(row);
  const line = newestWith(row, 'said')?.said?.findings;
  if (!rows && !line) return '';
  const c = rows ? counts(rows) : {};
  const groups = rows ? [...new Set(rows.map((r) => groupOf(r.id)))] : [];
  const legend = [['confirmed', 'confirmed'], ['probable', 'probable'], ['unmet', 'unmet'], ['not_run', 'not run'], ['other', 'other']].filter(([k]) => c[k]);
  return card(rows ? 'Acceptance criteria' : 'Findings', html`${rows ? html`<div class="acgrid">${groups.map((g) => html`<div class="acrow"><span class="acg">${g === '·' ? 'Other' : `AC-${g}`}</span><span class="acs">${rows.filter((r) => groupOf(r.id) === g).map((r) => html`<i class="ac-sq ${r.status}${r.kind === 'derived' ? ' derived' : ''}" title="${r.id}: ${r.expected} (${r.note || r.status})"></i>`)}</span></div>`)}</div>
    <div class="aclegend">${legend.map(([k, w]) => html`<span><i class="ac-sq ${k}"></i>${w} ${c[k]}</span>`)}${rows.some((r) => r.kind === 'derived') ? html`<span><i class="ac-sq confirmed derived"></i>derived by the run</span>` : ''}</div>` : ''}
    ${line ? html`<p class="acfind"><b>Findings</b> ${line}</p>` : ''}`, { cls: 'tk-side-card' });
}

/** The bar on a board's card. */
export function criteriaBar(row) {
  const rows = criteriaOfRow(row);
  if (!rows) return '';
  const asked = askedOf(rows);
  const c = counts(asked);
  const seg = (k) => (c[k] ? html`<i class="${k}" style="width:${(100 * c[k]) / asked.length}%"></i>` : '');
  return html`<div class="acbar" title="${c.confirmed ?? 0} confirmed, ${c.probable ?? 0} probable, of ${asked.length} ticket criteria"><span class="acbar-t">${seg('confirmed')}${seg('probable')}${seg('unmet')}${seg('not_run')}</span><span>${c.confirmed ?? 0}/${asked.length} criteria</span></div>`;
}

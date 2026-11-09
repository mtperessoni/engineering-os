// The top of a ticket's page: its type, state and status tags in the head, then what happened, where it stands now, what
// ran and what is left. Pure markup; the decisions are shared/ticket-status.mjs and ui/answers.js.
import { cut, dur, plural, tok } from '../../../shared/format.mjs';
import { pipelineResult } from '../../../shared/pipeline.mjs';
import { statusWord } from '../../../shared/tasks.mjs';
import { journeyOf, statusTags, workType } from '../../../shared/ticket-status.mjs';
import { ms } from '../../../shared/time.mjs';
import { FLOW_WORDS, PIPELINE_WORDS, SOURCE_WORDS, WORK_STATE_WORDS } from '../../../shared/vocab.mjs';
import { pbName, rowRepos, staleRunIds, taskRuns, taskSessions, taskTotals } from '../derive.js';
import { html } from '../html.js';
import { askedOf, columnOf, counts, criteriaOfRow, listed, notesOf, pendingOf, span } from './answers.js';
import { ownerName } from './flow.js';
import { runNo } from './runs.js';
import { nextText, safeUrl } from './stage.js';
import { MS_LOOK, whenOf } from './task.js';

const TAG_ICON = { done: '✓', now: '●', warn: '!', bad: '✕', todo: '○' };
const CRITERIA = [['confirmed', 'var(--good)'], ['probable', 'var(--warning)'], ['unmet', 'var(--critical)'], ['not_run', 'var(--axis)'], ['other', 'var(--muted)']];
const SHARE_COLORS = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)'];

/** The type as the strongest mark of the head: bug or feature at a glance, and "not recorded" in grey when nothing says. */
export function typeTag(row, runs, sources) {
  const t = workType({ kind: row.kind, bug: row.bug, trackerType: row.tracker_type ?? listed(row, sources).task?.type ?? null, runs });
  return html`<span class="wtype ${t.key}" title="From ${t.from}">${t.word}</span>`;
}

function tagItem(t, row) {
  const url = t.key === 'pr' ? safeUrl(row.stage?.pr?.url) : '';
  const said = [t.tip, t.ts ? whenOf(t.ts) : '', t.probable ? 'probable: from what its sessions did, no run recorded it' : ''].filter(Boolean).join('\n');
  const body = html`<span class="stag-i" aria-hidden="true">${TAG_ICON[t.state]}</span>${t.word}${t.probable ? ' · probable' : ''}`;
  return html`<li class="stag ${t.state}${t.probable ? ' prob' : ''}" data-tag="${t.key}"${said ? html` data-tip="${said}"` : ''}>${url ? html`<a href="${url}" target="_blank" rel="noopener noreferrer">${body}</a>` : body}</li>`;
}

/** The status tags in the order of the work. `runs`: with their findings, when the page has them. */
export const statusRow = (row, runs) => html`<ol class="stags" aria-label="Status of this ticket">${statusTags({ kind: row.kind, bug: row.bug, milestones: row.milestones, runs, stage: row.stage, workState: row.work_state }).map((t) => tagItem(t, row))}</ol>`;

/** Its state in one pill, and how long it has been in that column. */
export function statePill(row) {
  const [cls, icon, word] = WORK_STATE_WORDS[row.work_state] ?? ['', '•', row.work_state ?? ''];
  return html`<span class="pill tk-state ${cls}" title="${WORK_STATE_WORDS[row.work_state]?.[3] ?? ''}"><span class="i" aria-hidden="true">${icon}</span>${word}</span>`;
}

function happened(row) {
  const { items, earlier } = journeyOf(row.milestones?.events);
  const did = notesOf(row).filter((n) => n.did).at(-1)?.did;
  const commits = [...new Set(taskSessions(row).flatMap((x) => x.commits ?? []).map((c) => c.subject).filter(Boolean))];
  const said = did ? [cut(did, 130)] : commits.slice(0, 2).map((s) => cut(s, 80));
  const list = items.length ? html`<ol class="ovj">${earlier ? html`<li class="ovj-more">+${earlier} earlier</li>` : ''}${items.map((m) => {
    const [icon, c] = MS_LOOK[m.key] ?? ['•', ''];
    return html`<li class="ovj-i ${c}${m.source === 'inferred' ? ' inf' : ''}" data-tip="${m.text ?? m.label ?? m.key}"><span class="ovj-dot" aria-hidden="true">${icon}</span><b>${m.label ?? m.key}${m.count > 1 ? ` ×${m.count}` : ''}</b><small>${m.source === 'inferred' ? 'probable · ' : ''}${whenOf(m.ts)}</small></li>`;
  })}</ol>` : html`<p class="ov-none">Nothing recorded yet.</p>`;
  return html`${list}${said.map((s) => html`<p class="ov-said">${s}</p>`)}`;
}

/** The criteria as a ring: what is confirmed at a glance, in the words of the matrix. */
function askedBlock(row) {
  const rows = criteriaOfRow(row);
  if (!rows) {
    const shaped = taskRuns(row).some((r) => r.criteria);
    return html`<p class="ov-none">${shaped ? 'A run recorded a matrix in a shape this page cannot count. Its report has it.' : 'Acceptance criteria not recorded.'}</p>`;
  }
  const asked = askedOf(rows);
  const c = counts(asked);
  const n = asked.length;
  const R = 15.915; // a circumference of 100, so a dash is a percentage
  let at = 25;
  const arcs = CRITERIA.filter(([k]) => c[k]).map(([k, color]) => {
    const part = (100 * c[k]) / n;
    const a = html`<circle cx="18" cy="18" r="${R}" fill="none" stroke="${color}" stroke-width="4" stroke-dasharray="${part} ${100 - part}" stroke-dashoffset="${at}"></circle>`;
    at -= part;
    return a;
  });
  const rest = [c.probable ? `${c.probable} probable` : '', c.unmet ? `${c.unmet} unmet` : '', c.not_run ? `${c.not_run} not run` : '', c.other ? `${c.other} with another status` : ''].filter(Boolean).join(', ');
  const derived = rows.filter((r) => r.kind === 'derived').length;
  return html`<div class="ov-ask"><svg class="ov-ring" viewBox="0 0 36 36" role="img" aria-label="${c.confirmed ?? 0} of ${n} ticket criteria confirmed"><circle cx="18" cy="18" r="${R}" fill="none" stroke="var(--surface-3)" stroke-width="4"></circle>${arcs}</svg><div><b>${c.confirmed ?? 0} of ${n}</b> ticket criteria confirmed<small>${rest || 'None left open'}${derived ? ` · ${plural(derived, 'more criterion', 'more criteria')} derived by the run` : ''}</small></div></div>`;
}

function nowBlock(row, sources) {
  const column = columnOf(row, sources);
  const t = taskTotals(row);
  const repos = rowRepos(row).length;
  const since = ms(row.stage?.since);
  const { task, source } = listed(row, sources);
  const tracker = task?.status ? `${statusWord(source, task.status)} in ${SOURCE_WORDS[source] ?? 'its source'}` : row.tracker_status ? `${row.tracker_status}, as a session last saw it` : '';
  const facts = [[t.sessions, 'sessions', `${plural(t.sessions, 'work session')}`], [dur(t.active), 'of agent time', "The sum of its sessions' active time, from their transcripts"], [t.commits, t.commits === 1 ? 'commit' : 'commits', `${plural(t.commits, 'commit')}${repos ? ` in ${plural(repos, 'repository', 'repositories')}` : ''}`]];
  return html`<div class="ov-state"><b>${FLOW_WORDS[column][0]}</b>${since ? html`<small>for ${span(since, Date.now())}</small>` : ''}</div>
    ${tracker ? html`<p class="ov-track">${tracker}</p>` : ''}
    ${askedBlock(row)}
    <div class="ov-facts">${facts.map(([v, l, tip]) => html`<span title="${tip}"><b>${v}</b>${l}</span>`)}</div>`;
}

/** A run as a coloured tile by its result; a click goes to it in the list under the story. */
function runTile(r, stale) {
  const [cls, icon, word] = PIPELINE_WORDS[pipelineResult(r, { stale })];
  return html`<button class="ovr ${cls}" data-jump="run-${r.id}" title="${word}"><span class="ovr-i" aria-hidden="true">${icon}</span><span>${`${pbName(r.playbook) || r.folder} ${runNo(r)}`.trim()}</span></button>`;
}

/** What the tokens went to, one bar: a colour per playbook or skill, the rest grey. */
function shareBar(used) {
  const owners = (used?.owners ?? []).filter((o) => o.new > 0).sort((a, b) => b.new - a.new);
  const total = owners.reduce((n, o) => n + o.new, 0);
  if (!total) return '';
  const named = owners.filter((o) => o.kind !== 'none');
  const none = owners.find((o) => o.kind === 'none');
  if (!named.length) return html`<div class="ov-keys"><span class="muted">${tok(total)} new tokens, no skill or playbook</span></div>`;
  const top = named.slice(0, 5);
  const color = (i) => SHARE_COLORS[i % SHARE_COLORS.length];
  const seg = (o, c) => html`<span style="width:${((100 * o.new) / total).toFixed(2)}%;background:${c}" data-tip="${ownerName(o)}\n${tok(o.new)} new tokens"></span>`;
  return html`<div class="ov-share" role="img" aria-label="${tok(total)} new tokens, most in ${ownerName(owners[0])}">${named.map((o, i) => seg(o, i < top.length ? color(i) : 'var(--axis)'))}${none ? seg(none, 'var(--surface-3)') : ''}</div>
    <div class="ov-keys">${top.map((o, i) => html`<span><i style="background:${color(i)}"></i>${ownerName(o)}</span>`)}<span class="muted">${tok(total)} new tokens</span></div>`;
}

function ranBlock(runs, flow) {
  const stale = staleRunIds();
  const tiles = runs.length ? html`<div class="ovrs">${[...runs].sort((a, b) => (ms(a.started) || 0) - (ms(b.started) || 0)).map((r) => runTile(r, stale.has(r.id)))}</div>` : html`<p class="ov-none">No playbook run.</p>`;
  if (!flow || flow.loading) return html`${tiles}<p class="ov-none">Reading the transcripts…</p>`;
  const agents = flow.used?.agents ?? [];
  const mcp = flow.used?.mcp ?? [];
  return html`${tiles}${shareBar(flow.used)}${agents.length || mcp.length ? html`<div class="ov-chips">${agents.map((a) => html`<span class="ov-chip agent" title="${plural(a.runs, 'run')} · ${tok(a.new)} new tokens">${a.type}${a.runs > 1 ? ` ×${a.runs}` : ''}</span>`)}${mcp.map((m) => html`<span class="ov-chip mcp" title="${plural(m.uses, 'call')}">${m.server}</span>`)}</div>` : ''}`;
}

function pendingBlock(row, sources) {
  const { items, none, source } = pendingOf(row, sources);
  const next = row.stage && row.stage.stage !== 'closed' && row.stage.holder !== 'agent' ? nextText(row.stage) : '';
  const head = items.length ? html`<div class="ov-count"><b>${items.length}</b> ${items.length === 1 ? 'thing' : 'things'} left</div>` : html`<p class="ov-none">${none ? 'Nothing left: its last record leaves nothing open.' : 'Not recorded: no note or report says what is left.'}</p>`;
  return html`${head}${items.length ? html`<ul class="ov-left">${items.slice(0, 5).map((x) => html`<li>${cut(x, 110)}</li>`)}${items.length > 5 ? html`<li class="more">+${items.length - 5} more</li>` : ''}</ul>` : ''}
    ${next ? html`<p class="ov-next"><span aria-hidden="true">→</span> ${next}</p>` : ''}<div class="ov-src">${source}</div>`;
}

const col = (name, body, cls = '') => html`<section class="ov-col ${cls}"><h2 class="ov-k">${name}</h2>${body}</section>`;

/** What the owner opens a ticket for, in four columns. `flow`: what ran (ticket-flow), read behind the page. */
export function overview(row, { sources, flow, runs }) {
  const left = pendingOf(row, sources).items.length;
  return html`<div class="ov-grid">${col('What happened', happened(row))}${col('Now', nowBlock(row, sources))}${col('What ran', ranBlock(runs, flow))}${col('Pending and next', pendingBlock(row, sources), left ? 'warn' : '')}</div>`;
}

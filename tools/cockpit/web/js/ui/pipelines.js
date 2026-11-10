// A playbook run as a pipeline (#/playbook-runs, Playbooks' Runs tab): its result, its phases as nodes, opening in place on what failed, in which
// phase and which sessions ran it. Pure markup but for the run details an open row reads; the rules are shared/pipeline.mjs.
import { dur, plural } from '../../../shared/format.mjs';
import { phaseNodes, pipelineResult } from '../../../shared/pipeline.mjs';
import { ms } from '../../../shared/time.mjs';
import { PIPELINE_WORDS, table } from '../../../shared/vocab.mjs';
import { detail } from '../api.js';
import { clock } from '../clock.js';
import { pbName, projName, sesName, staleRunIds, subjectTitle } from '../derive.js';
import { html } from '../html.js';
import { S, shown } from '../state.js';
import { href, link, pageOf } from './parts.js';
import { runBody, runFacts, runNo, runWhy } from './runs.js';

const NODE_ICON = table({ done: '✓', current: '●', waiting: '⏸', failed: '✕', blocked: '✕', skipped: '–', upcoming: '' });
const NODE_WORD = table({ done: 'done', current: 'running now', waiting: 'waiting for you', failed: 'failed', blocked: 'blocked', skipped: 'skipped', upcoming: 'not reached' });
const RUNS_PAGE = 15;

/** Every run with its result. */
export const withResults = (runs) => { const stale = staleRunIds(); return runs.map((r) => ({ r, result: pipelineResult(r, { stale: stale.has(r.id) }) })); };

/** Its phases as a line of nodes; a tooltip names each. */
function nodes(run) {
  const list = phaseNodes(run);
  if (!list.length) return html`<span class="pipe-nodes none">no phases recorded</span>`;
  const said = list.map((n) => `${n.title}: ${NODE_WORD[n.state] ?? n.state}`).join(', ');
  return html`<span class="pipe-nodes" role="img" aria-label="${said}">${list.map((n) => html`<span class="pnode ${n.state}" data-tip="${n.title}\n${NODE_WORD[n.state] ?? n.state}"><span aria-hidden="true">${NODE_ICON[n.state] ?? ''}</span></span>`)}</span>`;
}

/** The phases in words, with how long each took and where it stopped. */
function phaseList(run) {
  const list = phaseNodes(run);
  if (!list.length) return '';
  const minutes = (n) => { const a = ms(n.start), b = ms(n.end); return a && b && b > a ? dur(Math.round((b - a) / 60000)) : ''; };
  return html`<ol class="pipe-phases">${list.map((n) => html`<li class="pphase ${n.state}"><span class="pnode ${n.state}"><span aria-hidden="true">${NODE_ICON[n.state] ?? ''}</span></span><b>${n.title}</b><small>${[NODE_WORD[n.state] ?? n.state, minutes(n), n.steps ? plural(n.steps, 'step') : ''].filter(Boolean).join(' · ')}</small></li>`)}</ol>`;
}

/** Which sessions ran it, each a link; a session only probably linked says so. */
function sessionsOf(run) {
  const list = (S.snap.sessions ?? []).flatMap((x) => { const l = x.runs?.find((q) => q.run === run.id); return l ? [{ x, sure: l.link === 'confirmed' }] : []; });
  if (!list.length) return html`<p class="hint">No session is linked to this run.</p>`;
  return html`<div class="pipe-who"><b>${plural(list.length, 'session')}</b>${list.map(({ x, sure }) => html`<span class="pipe-ses${sure ? '' : ' prob'}"${sure ? '' : html` title="Probably: nothing but its timing links it"`}>${link(href.session(x.id), sesName(x))}</span>`)}</div>`;
}

/** One run: a line, opening in place. */
async function pipeRow({ r, result }) {
  const row = S.snap.subjects.find((x) => x.project === r.project && x.subject === r.subject);
  const [cls, icon, word, help] = PIPELINE_WORDS[result];
  const key = `pipe-${r.id}`;
  const open = shown(key);
  const full = open ? (await detail('run', r.id)) ?? r : null;
  return html`<li class="pipe-i ${cls}${open ? ' open' : ''}" id="pipe-${r.id}"><button class="pipe-head" data-show="${key}" aria-expanded="${String(open)}">
      <span class="pipe-status ${cls}" title="${help}"><span aria-hidden="true">${icon}</span></span>
      <span class="pipe-main"><span class="pipe-title"><b>${pbName(r.playbook) || r.folder}</b> ${runNo(r)}<span class="pipe-word">${word}</span></span><span class="pipe-task">${subjectTitle(row ?? { subject: r.subject })} · ${projName(r.project)}</span>${runFacts(r)}${open ? '' : runWhy(r)}</span>
      ${nodes(r)}<span class="ritem-chev" aria-hidden="true">${open ? '▾' : '▸'}</span></button>
    ${open ? html`<div class="pipe-body"><div class="pipe-links">${sessionsOf(full)}<a class="btn ghost" href="${href.run(r.id)}">Open the ticket</a></div>${phaseList(full)}${runBody(full, r.project)}</div>` : ''}</li>`;
}

/** One square per run, oldest to newest: the shape of the last runs at a glance; a click goes to the run, or to the page
 *  that holds it. */
function strip(list) {
  const here = Math.min(S.page.pipelines ?? 0, Math.ceil(list.length / RUNS_PAGE) - 1);
  const asc = list.map((x, i) => ({ ...x, on: Math.floor(i / RUNS_PAGE) })).reverse();
  return html`<ol class="pipe-strip" aria-label="The runs, oldest to newest">${asc.map(({ r, result, on }) => {
    const [cls, icon, word] = PIPELINE_WORDS[result];
    return html`<li><button class="pipe-sq ${cls}" ${on === here ? html`data-jump="pipe-${r.id}"` : html`data-page="pipelines|${on}"`} data-tip="${pbName(r.playbook)} ${runNo(r)}\n${word}${r.started ? `\n${clock(r.started)}` : ''}" aria-label="${pbName(r.playbook)} ${runNo(r)}: ${word}"><span aria-hidden="true">${icon}</span></button></li>`;
  })}</ol>`;
}

/** The runs, newest first, one page at a time. */
export async function pipeList(list) {
  const { items, pager } = pageOf('pipelines', list, RUNS_PAGE);
  return html`<ol class="pipe-list">${await Promise.all(items.map(pipeRow))}</ol>${pager}`;
}

export { strip as pipeStrip };

/** Playbooks' two tabs (plan 037): its runs, did they succeed; what each playbook costs. */
export const playbookTabs = (on) => html`<nav class="ana-tabs" aria-label="Playbook views">${[['runs', '#/playbook-runs', 'Runs'], ['cost', '#/runs', 'Cost']].map(([k, to, w]) => html`<a href="${to}" class="${on === k ? 'on' : ''}"${on === k ? html` aria-current="page"` : ''}>${w}</a>`)}</nav>`;

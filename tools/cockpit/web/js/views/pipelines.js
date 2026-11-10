// #/playbook-runs (Playbooks' Runs tab; #/pipelines before plan 037): every playbook run as a pipeline: did it succeed, and on a
// click what failed, where and in which session. A filter by playbook is a plain link (#/playbook-runs/<playbook>); by result and project, chips. Newest first, so a list being
// read never reorders by itself.
import { plural } from '../../../shared/format.mjs';
import { pipelineCounts } from '../../../shared/pipeline.mjs';
import { ms } from '../../../shared/time.mjs';
import { PIPELINE_WORDS } from '../../../shared/vocab.mjs';
import { pbName, projName } from '../derive.js';
import { html } from '../html.js';
import { S } from '../state.js';
import { card, empty } from '../ui/parts.js';
import { pipeList, pipeStrip, playbookTabs, withResults } from '../ui/pipelines.js';

export async function viewPipelines(playbook) {
  const all = [...(S.snap.runs ?? [])].sort((a, b) => (ms(b.started ?? b.updated) || 0) - (ms(a.started ?? a.updated) || 0));
  const head = (n) => html`<div class="hero"><div class="flex-1"><h1>Playbooks</h1><div class="meta">${plural(n, 'playbook run')}, newest first · a click opens what failed and which session ran it · where each ticket stands is <a href="#/pipeline">Pipeline</a></div></div></div>${playbookTabs('runs')}`;
  if (!all.length) return html`${head(0)}${empty('No playbook has run yet.')}`;
  const byPlaybook = playbook ? all.filter((r) => r.playbook === playbook) : all;
  const byProject = S.pipeProject === 'all' ? byPlaybook : byPlaybook.filter((r) => r.project === S.pipeProject);
  const rated = withResults(byProject);
  const shown = S.pipeResult === 'all' ? rated : rated.filter((x) => x.result === S.pipeResult);
  const chip = (attr, value, text, on, cls = '') => html`<button class="chip ${cls}${on ? ' on' : ''}" data-${attr}="${value}" aria-pressed="${String(on)}">${text}</button>`;
  const linkChip = (to, text, on) => html`<a class="chip${on ? ' on' : ''}" href="${to}"${on ? html` aria-current="true"` : ''}>${text}</a>`;
  const results = html`<div class="rfilters" role="group" aria-label="Filter by result">${chip('pipe-result', 'all', html`All <span class="count">${rated.length}</span>`, S.pipeResult === 'all')}${pipelineCounts(rated.map((x) => x.result)).map(([k, n]) => chip('pipe-result', k, html`<span class="pipe-dot ${PIPELINE_WORDS[k][0]}" aria-hidden="true"></span>${PIPELINE_WORDS[k][2]} <span class="count">${n}</span>`, S.pipeResult === k))}</div>`;
  const names = [...new Set(all.map((r) => r.playbook).filter(Boolean))].sort();
  const playbooks = names.length > 1 ? html`<nav class="rfilters" aria-label="Filter by playbook">${linkChip('#/playbook-runs', 'All playbooks', !playbook)}${names.map((p) => linkChip(`#/playbook-runs/${encodeURIComponent(p)}`, pbName(p), p === playbook))}</nav>` : '';
  const projects = [...new Set(all.map((r) => r.project))];
  const byProjectChips = projects.length > 1 ? html`<div class="rfilters" role="group" aria-label="Filter by project">${chip('pipe-project', 'all', 'All projects', S.pipeProject === 'all')}${projects.map((p) => chip('pipe-project', p, projName(p), S.pipeProject === p))}</div>` : '';
  const body = shown.length ? html`${pipeStrip(shown)}${await pipeList(shown)}` : empty('No run matches these filters.');
  return html`${head(shown.length)}${card('Runs', html`<div class="pipe-filters">${results}${playbooks}${byProjectChips}</div>${body}`, { flush: true, cls: 'pipe-card' })}`;
}

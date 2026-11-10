// #/runs: what each playbook costs and where (ui/playbooks.js), Playbooks' Cost tab. The runs themselves, did they succeed and
// why not, are its Runs tab (#/playbook-runs). A filter by playbook is a plain link (#/runs/<playbook>).
import { plural } from '../../../shared/format.mjs';
import { playbookUsage } from '../api.js';
import { pbName } from '../derive.js';
import { html } from '../html.js';
import { S } from '../state.js';
import { empty } from '../ui/parts.js';
import { playbooksBoard } from '../ui/playbooks.js';
import { playbookTabs } from '../ui/pipelines.js';

export async function viewRuns(playbook) {
  const all = S.snap.runs ?? [];
  const head = (n) => html`<div class="hero"><div class="flex-1"><h1>Playbooks</h1><div class="meta">What each playbook costs over ${plural(n, 'run')} · <a href="#/insights/skills">all skills and subagents, ours or not</a></div></div></div>${playbookTabs('cost')}`;
  if (!all.length) return html`${head(0)}${empty('No playbook has run yet.')}`;
  const names = [...new Set(all.map((r) => r.playbook).filter(Boolean))].sort();
  const count = (p) => all.filter((r) => r.playbook === p).length;
  const chip = (to, text, on) => html`<a class="chip${on ? ' on' : ''}" href="${to}"${on ? html` aria-current="true"` : ''}>${text}</a>`;
  const filters = names.length > 1 ? html`<nav class="rfilters" aria-label="Filter by playbook">${chip('#/runs', 'All', !playbook)}${
    names.map((p) => chip(`#/runs/${encodeURIComponent(p)}`, html`${pbName(p)} <span class="count">${count(p)}</span>`, p === playbook))}</nav>` : '';
  const shown = playbook ? all.filter((r) => r.playbook === playbook) : all;
  const board = playbooksBoard(await playbookUsage(), playbook);
  if (!shown.length) return html`${head(0)}${filters}${empty(`No ${pbName(playbook)} run.`)}`;
  return html`${head(shown.length)}${filters}${board}`;
}

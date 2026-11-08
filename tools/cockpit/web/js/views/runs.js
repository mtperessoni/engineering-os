// #/runs (plan 026 slice 5): every playbook run across projects, what waits for the owner first, then what each playbook
// costs and where (ui/playbooks.js), then the rest newest first. A filter by playbook is a plain link (#/runs/<playbook>).
// A run opens on its ticket.
import { plural } from '../../../shared/format.mjs';
import { ms } from '../../../shared/time.mjs';
import { playbookUsage } from '../api.js';
import { pbName, projName, subjectTitle } from '../derive.js';
import { html } from '../html.js';
import { S } from '../state.js';
import { card, empty, href, pageOf } from '../ui/parts.js';
import { playbooksBoard } from '../ui/playbooks.js';
import { closedRun, miniSteps, runFacts, runMarks, runNo, runWhy } from '../ui/runs.js';

const finished = (r) => r.legacy || closedRun(r);
const SECTIONS = [
  ['Waiting for you', (r) => Boolean(r.waiting), 'answer these first'],
  ['Running', (r) => !r.waiting && !finished(r), ''],
  ['Finished', (r) => !r.waiting && finished(r), ''],
];

function line(r) {
  const row = S.snap.subjects.find((x) => x.project === r.project && x.subject === r.subject);
  return html`<a class="rline" href="${href.run(r.id)}"><span class="rline-main"><span class="rline-title"><b>${pbName(r.playbook) || r.folder}</b> ${runNo(r)}<span class="rline-task">${
    subjectTitle(row ?? { subject: r.subject })}</span><span class="count">${projName(r.project)}</span></span>${runFacts(r)}${runWhy(r)}</span><span class="ritem-side">${miniSteps(r, { inLink: true })}${runMarks(r)}</span></a>`;
}

export async function viewRuns(playbook) {
  const all = [...(S.snap.runs ?? [])].sort((a, b) => (ms(b.started ?? b.updated) || 0) - (ms(a.started ?? a.updated) || 0));
  const head = (n) => html`<div class="hero"><div class="flex-1"><h1>Playbooks</h1><div class="meta">${plural(n, 'playbook run')}, what waits for you first</div></div></div>`;
  if (!all.length) return html`${head(0)}${empty('No playbook has run yet.')}`;
  const names = [...new Set(all.map((r) => r.playbook).filter(Boolean))].sort();
  const count = (p) => all.filter((r) => r.playbook === p).length;
  const chip = (to, text, on) => html`<a class="chip${on ? ' on' : ''}" href="${to}"${on ? html` aria-current="true"` : ''}>${text}</a>`;
  const filters = names.length > 1 ? html`<nav class="rfilters" aria-label="Filter by playbook">${chip('#/runs', 'All', !playbook)}${
    names.map((p) => chip(`#/runs/${encodeURIComponent(p)}`, html`${pbName(p)} <span class="count">${count(p)}</span>`, p === playbook))}</nav>` : '';
  const shown = playbook ? all.filter((r) => r.playbook === playbook) : all;
  const sections = SECTIONS.map(([title, holds, hint]) => {
    const list = shown.filter(holds);
    if (!list.length) return '';
    const { items, pager } = pageOf(`runs-${title}`, list, 20);
    return card(title, html`<div class="rlist">${items.map(line)}</div>${pager}`, { flush: true, hint: hint || plural(list.length, 'run') });
  });
  const board = playbooksBoard(await playbookUsage(), playbook);
  if (!shown.length) return html`${head(0)}${filters}${empty(`No ${pbName(playbook)} run.`)}`;
  return html`${head(shown.length)}${filters}${sections[0]}${board}${sections.slice(1)}`;
}

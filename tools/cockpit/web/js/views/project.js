// A project: its board, new work per day, friction over time.
import { plural, tok } from '../../../shared/format.mjs';
import { dayOf, lastDays } from '../../../shared/time.mjs';
import { stackedBars } from '../charts/bars.js';
import { ago } from '../clock.js';
import { laneOfRow, projName } from '../derive.js';
import { esc } from '../html.js';
import { S } from '../state.js';
import { card, empty, link, pill, projBadge, tipAttr } from '../ui/parts.js';
import { board, boardControls } from '../ui/work.js';

export function viewProject(id) {
  const s = S.snap;
  const p = s.projects.find((x) => x.id === id);
  if (!p) return empty(`No project ${id}.`);
  const all = s.subjects.filter((r) => r.project === id && !r.alias_of);
  const rows = all.filter((r) => S.adhoc || S.details || r.kind !== 'adhoc');
  const lanes = all.map(laneOfRow);
  const count = (k) => lanes.filter((l) => l === k).length;
  const days = lastDays(14);
  const ses = s.sessions.filter((x) => x.project === id);
  const daily = days.map((d) => { const xs = ses.filter((x) => dayOf(x.started) === d); return { label: d.slice(5), values: { fresh: xs.reduce((n, x) => n + (x.tokens_new ?? 0), 0) } }; });
  const reads = ses.filter((x) => days.includes(dayOf(x.started))).reduce((n, x) => n + (x.tokens_by?.cache_read ?? 0), 0);
  const flags = ['last_check_red', 'agent_error', 'denied', 'interrupted', 'compacted', 'no_check_after_edit'];
  const heatMax = Math.max(1, ...flags.flatMap((f) => days.map((d) => ses.filter((x) => dayOf(x.started) === d && x.flags.includes(f)).length)));
  const heat = `<div class="heat" style="grid-template-columns: max-content repeat(${days.length}, minmax(14px, 1fr))"><span></span>${days.map((d) => `<span class="day">${esc(d.slice(8))}</span>`).join('')}${flags.map((f) => `<span class="lbl">${esc(f.replaceAll('_', ' '))}</span>${days.map((d) => { const n = ses.filter((x) => dayOf(x.started) === d && x.flags.includes(f)).length; return `<span class="cell" style="${n ? `background:color-mix(in srgb, var(--s1) ${20 + Math.round((80 * n) / heatMax)}%, var(--surface-2))` : ''}" ${tipAttr([`${n} session(s)`, `${f.replaceAll('_', ' ')} · ${d}`])}></span>`; }).join('')}`).join('')}</div>`;
  return `
    <div><div class="crumbs">${link('#/', 'Now')} / project</div>
    <div class="hero"><div><h1>${esc(projName(id))}</h1><div class="status-text">${count('working') ? `${pill('busy', `${count('working')} working`)}` : ''}${count('needs') ? pill('idle', `${count('needs')} need you`) : ''}${count('stalled') ? pill('partial', `${count('stalled')} stalled`) : ''}${count('finished') ? pill('done', `${count('finished')} finished`) : ''}<span class="muted">${plural(all.length, 'subject')} · last activity ${esc(ago(p.last))}</span></div>
    <div class="meta">${p.registered ? '' : 'Work whose folder matches no registered project. '}${p.repos?.length ? `Repositories: ${p.repos.map((r) => esc(r.name !== r.key ? `${r.key} · ${r.name}` : r.key)).join(', ')}. ` : ''}${p.lessons ? `${plural(p.lessons, 'lesson')} waiting for triage in the Vault inbox.` : ''} ${projBadge(id)}</div></div></div></div>
    ${boardControls(false)}
    ${board(rows)}
    <div class="grid g-2">
      ${card('New work per day', stackedBars(daily, [{ key: 'fresh', name: 'new tokens', color: 'var(--s1)' }]), { hint: `last 14 days · plus ${tok(reads)} tokens of context re-read from cache` })}
      <div class="tech">${card('Friction over time', heat, { hint: 'sessions with each flag, by day started' })}</div>
    </div>`;
}

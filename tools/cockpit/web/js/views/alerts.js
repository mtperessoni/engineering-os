// Alerts: every alert by severity.
import { plural } from '../../../shared/format.mjs';
import { ago } from '../clock.js';
import { esc } from '../html.js';
import { S, shown } from '../state.js';
import { card, reveal, sevBadge, tech } from '../ui/parts.js';
import { alertList } from '../ui/work.js';

export function viewAlerts() {
  const s = S.snap;
  const list = s.alerts.filter((a) => (S.sev === 'all' ? true : S.sev === 'top' ? a.severity === 'critical' || a.severity === 'high' : a.severity === S.sev || a.id === S.sev));
  const chip = (v, label, n) => `<button class="chip${S.sev === v ? ' on' : ''}" data-sev="${esc(v)}">${esc(label)} <span class="count">${n}</span></button>`;
  const ids = [...new Set(s.alerts.map((a) => a.id))].sort();
  return `<div class="page-head"><div><h1>Alerts</h1><div class="sub">Raised from what the stores say now. A run waiting longer than ${s.limits.waitMin} min, an active run with no session for ${s.limits.staleMin} min, a context over ${Math.round(s.limits.contextShare * 100)} %; session alerts look back ${s.limits.alertLookbackHours} h.</div></div></div>
    <div class="filters">${chip('top', 'Critical and high', s.alerts.filter((a) => a.severity === 'critical' || a.severity === 'high').length)}${chip('medium', 'Medium', s.alerts.filter((a) => a.severity === 'medium').length)}${chip('low', 'Minor', s.alerts.filter((a) => a.severity === 'low').length)}${chip('all', 'All', s.alerts.length)}${tech(ids.map((id) => chip(id, id.replace('ALR-', '').toLowerCase(), s.alerts.filter((a) => a.id === id).length)).join(''))}</div>
    ${card('Alerts', alertList(list), { hint: `${list.length} shown`, flush: true })}
    ${(s.alerts_resolved ?? []).length ? `<div>${reveal('alerts-resolved', `${plural(s.alerts_resolved.length, 'alert')} resolved by later work`)}</div>${shown('alerts-resolved') ? card('Resolved by later work', `<div class="list">${s.alerts_resolved.map((a) => `<div class="row">${sevBadge(a.severity)}<div class="main"><div class="title">${esc(a.title)}</div><div class="meta"><span>${esc(a.subject ?? '')}</span><span class="sep">resolved: ${esc(a.resolved_by)}</span></div></div><div class="side">${esc(ago(a.since))}</div></div>`).join('')}</div>`, { flush: true }) : ''}` : ''}
    ${(s.alerts_quality ?? []).length ? `<div>${reveal('alerts-quality', `${plural(s.alerts_quality.length, 'quality signal')} (friction, no check, unfiled): for analytics, not action`)}</div>${shown('alerts-quality') ? card('Quality signals', alertList(s.alerts_quality, 'alerts-q'), { flush: true }) : ''}` : ''}`;
}

// Alerts: every alert by severity.
import { plural } from '../../../shared/format.mjs';
import { ago } from '../clock.js';
import { html } from '../html.js';
import { S, shown } from '../state.js';
import { card, reveal, sevBadge, tech } from '../ui/parts.js';
import { alertList } from '../ui/work.js';

export function viewAlerts() {
  const s = S.snap;
  const list = s.alerts.filter((a) => (S.sev === 'all' ? true : S.sev === 'top' ? a.severity === 'critical' || a.severity === 'high'
    : a.severity === S.sev || a.id === S.sev));
  const chip = (v, label, n) => html`<button class="chip${S.sev === v ? ' on' : ''}" data-sev="${v}">${label} <span class="count">${n}</span></button>`;
  const ids = [...new Set(s.alerts.map((a) => a.id))].sort();
  return html`<div class="page-head"><div><h1>Alerts</h1><div class="sub">Raised from what the stores say now. A run waiting longer than ${
    s.limits.waitMin} min, an active run with no session for ${s.limits.staleMin} min, a live context over ${
      Math.round(s.limits.contextTokens / 1000)}k or ${Math.round(s.limits.contextShare * 100)} % of its window; session alerts look back ${s.limits.alertLookbackHours} h.</div></div></div>
    <div class="filters">${chip('top', 'Critical and high', s.alerts.filter((a) => a.severity === 'critical' || a.severity === 'high').length)}${
      chip('medium', 'Medium', s.alerts.filter((a) => a.severity === 'medium').length)}${chip('low', 'Minor',
        s.alerts.filter((a) => a.severity === 'low').length)}${chip('all', 'All', s.alerts.length)}${tech(ids.map((id) => chip(id, id.replace('ALR-',
          '').toLowerCase(), s.alerts.filter((a) => a.id === id).length)))}</div>
    ${card('Alerts', alertList(list), { hint: html`${list.length} shown`, flush: true })}
    ${(s.alerts_resolved ?? []).length ? html`<div>${reveal('alerts-resolved', `${plural(s.alerts_resolved.length, 'alert')} resolved by later work`)}</div>${
      shown('alerts-resolved') ? card('Resolved by later work', html`<div class="list">${s.alerts_resolved.map((a) => html`<div class="row">${
        sevBadge(a.severity)}<div class="main"><div class="title">${a.title}</div><div class="meta"><span>${
          a.subject ?? ''}</span><span class="sep">resolved: ${a.resolved_by}</span></div></div><div class="side">${ago(a.since)}</div></div>`)}</div>`,
            { flush: true }) : ''}` : ''}
    ${(s.alerts_quality ?? []).length ? html`<div>${reveal('alerts-quality', `${plural(s.alerts_quality.length,
      'quality signal')} (friction, no check, unfiled): for analytics, not action`)}</div>${shown('alerts-quality') ? card('Quality signals',
        alertList(s.alerts_quality, 'alerts-q'), { flush: true }) : ''}` : ''}`;
}

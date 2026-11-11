// Small building blocks of every view: links, cards, KPIs, pills, badges, pager, reveal buttons, tooltips.
import { KIND, KIND_HELP, SEV, STATUS } from '../../../shared/vocab.mjs';
import { folderName, projSlug, runAddr, sesName } from '../derive.js';
import { html } from '../html.js';
import { S, shown } from '../state.js';

/** One page of a list, and its pager ("11–20 of 40 ‹ ›"); the page is kept per list across live updates. */
export function pageOf(key, list, size = 10) {
  const pages = Math.max(1, Math.ceil(list.length / size));
  const n = Math.max(0, Math.min(S.page[key] ?? 0, pages - 1));
  const items = list.slice(n * size, n * size + size);
  const pager = list.length > size ? html`<div class="pager"><span>${n * size + 1}–${Math.min(list.length,
    (n + 1) * size)} of ${list.length}</span><button class="chip" data-page="${key}|${n - 1}" ${n ? ''
      : 'disabled'} aria-label="previous page">‹</button><button class="chip" data-page="${key}|${n + 1}" ${n + 1 < pages ? ''
        : 'disabled'} aria-label="next page">›</button></div>` : '';
  return { items, pager };
}
export const kindChip = (k) => { const [l, i] = KIND[k] ?? KIND.ticket; return html`<span class="kind" title="${
  KIND_HELP[k] ?? ''}"><i aria-hidden="true">${i}</i>${l}</span>`; };
export const href = { home: '#/', work: '#/work', tokens: '#/insights/tokens', alerts: '#/alerts', crons: '#/crons', project: (p) => `#/p/${encodeURIComponent(projSlug(p))}`,
  ticket: (p, s) => `#/t/${encodeURIComponent(projSlug(p))}/${encodeURIComponent(s)}`, run: (id) => `#/r/${encodeURIComponent(runAddr(id))}`, session: (id) => `#/s/${
    encodeURIComponent(id)}` };
export const link = (h, text, cls = '') => html`<a href="${h}" class="${cls}">${text}</a>`;
export const card = (title, body, { hint = '', right = '', flush = false,
  cls = '' } = {}) => html`<section class="card ${cls}"><div class="card-head"><h2>${title}</h2>${hint ? html`<span class="hint">${hint}</span>` : ''}${right
    ? html`<div class="right">${right}</div>` : ''}</div><div class="card-body${flush ? ' flush' : ''}">${body}</div></section>`;
export const kpi = (label, value, foot = '') => html`<div class="card kpi"><div class="label">${label}</div><div class="value">${value}</div>${foot
  ? html`<div class="foot">${foot}</div>` : ''}</div>`;
export const empty = (t) => html`<div class="empty">${t}</div>`;
/** A tooltip, reached by keyboard too. `named`: a mark with no text of its own (a chart's bar, ring or segment) also takes
 *  the tooltip as its accessible name (plan 044); an element with visible text keeps its own. */
export const tipAttr = (lines, { named = false } = {}) => {
  const tip = lines.filter(Boolean);
  return named ? html`data-tip="${tip.join('\n')}" tabindex="0" role="img" aria-label="${tip.join('. ')}"` : html`data-tip="${tip.join('\n')}" tabindex="0"`;
};
export const tech = (markup) => html`<span class="tech">${markup}</span>`;
export const reveal = (key, label) => html`<button class="reveal" data-show="${key}" aria-expanded="${String(shown(key))}">${shown(key) ? '▴ Hide'
  : '▾ Show'} ${label}</button>`;
// "Open in VS Code" (plan 018 slice 2): one click. The button carries the session id only; the server brings forward the
// window that holds the session's folder and opens its tab (tools/cockpit/vscode.mjs, POST /api/open, ui/reply.js).
export const openBtn = (x, { primary = false } = {}) => {
  if (!x?.open?.session) return '';
  const where = folderName(x.cwd) || 'its folder';
  return html`<button class="btn${primary ? ' primary' : ''} open-vsc" data-open-session="${x.id}" title="Brings the VS Code window of ${where} forward and opens ${
    sesName(x)} in it">↗ Open in VS Code</button>`;
};
export const pill = (st, label) => { const [c, i, l] = STATUS[st] ?? ['', '•',
  st ?? '—']; return html`<span class="pill ${c}"><span class="i" aria-hidden="true">${i}</span>${label ?? l}</span>`; };
export const sevBadge = (s) => html`<span class="sev ${s}" title="${s} severity" aria-label="${s} severity">${SEV[s] ?? '?'}</span>`;

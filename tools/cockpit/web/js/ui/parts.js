// Small building blocks of every view: links, cards, KPIs, pills, badges, pager, reveal buttons, tooltips.
import { KIND, KIND_HELP, SEV, STATUS } from '../../../shared/vocab.mjs';
import { folderName, sesName } from '../derive.js';
import { html } from '../html.js';
import { S, shown } from '../state.js';

export const projBadge = (id) => (S.snap?.projects?.find((p) => p.id === id)?.name ? html`<span class="badge" title="project id">${id}</span>` : '');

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
export const href = { home: '#/', work: '#/work', tokens: '#/tokens', alerts: '#/alerts', project: (p) => `#/p/${encodeURIComponent(p)}`,
  ticket: (p, s) => `#/t/${encodeURIComponent(p)}/${encodeURIComponent(s)}`, run: (id) => `#/r/${encodeURIComponent(id)}`, session: (id) => `#/s/${
    encodeURIComponent(id)}` };
export const link = (h, text, cls = '') => html`<a href="${h}" class="${cls}">${text}</a>`;
export const card = (title, body, { hint = '', right = '', flush = false,
  cls = '' } = {}) => html`<section class="card ${cls}"><div class="card-head"><h2>${title}</h2>${hint ? html`<span class="hint">${hint}</span>` : ''}${right
    ? html`<div class="right">${right}</div>` : ''}</div><div class="card-body${flush ? ' flush' : ''}">${body}</div></section>`;
export const kpi = (label, value, foot = '') => html`<div class="card kpi"><div class="label">${label}</div><div class="value">${value}</div>${foot
  ? html`<div class="foot">${foot}</div>` : ''}</div>`;
export const empty = (t) => html`<div class="empty">${t}</div>`;
export const tipAttr = (lines) => html`data-tip="${lines.filter(Boolean).join('\n')}" tabindex="0"`;
export const tech = (markup) => html`<span class="tech">${markup}</span>`;
export const reveal = (key, label) => html`<button class="reveal" data-show="${key}" aria-expanded="${shown(key)}">${shown(key) ? '▴ Hide'
  : '▾ Show'} ${label}</button>`;
export const openBtn = (x) => (x?.open?.session ? html`<button class="chip open-vsc" data-open-session="${x.open.session}" data-open-window="${
  x.open.window ?? ''}" title="${html`Brings ${sesName(x)} forward in the VS Code window of ${
    folderName(x.cwd) || 'its folder'}`}">↗ Open in VS Code</button>` : '');

export function openInVsCode(t) {
  const vs = (u) => (/^vscode:\/\//.test(u ?? '') ? u : ''); // navigate to VS Code links only, whatever the page holds
  const openSession = vs(t.dataset.openSession), openWindow = vs(t.dataset.openWindow);
  if (!openSession) return;
  // First click: the folder's window, then the tab. A later click sends the tab link alone, in case the browser held it.
  if (openWindow && !t.dataset.opened) { location.href = openWindow; setTimeout(() => { location.href = openSession; }, 900); } else location.href = openSession;
  t.dataset.opened = '1';
  t.textContent = '↻ Open the tab again';
}
export const pill = (st, label) => { const [c, i, l] = STATUS[st] ?? ['', '•',
  st ?? '—']; return html`<span class="pill ${c}"><span class="i" aria-hidden="true">${i}</span>${label ?? l}</span>`; };
export const sevBadge = (s) => html`<span class="sev ${s}" title="${s}" aria-label="${s}">${SEV[s] ?? '?'}</span>`;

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
// A browser launches one vscode:// link per click (a second one is refused for want of a user gesture), and the page
// redraws its buttons every few seconds. So the folder's window goes on the first click, the session tab on the next,
// and which sessions are at that second step is kept here, by session link, not on the button.
const windowOpenedAt = new Map();
const STEP_MS = 2 * 60000; // later than this, another VS Code window may be the last active: start from the folder again
const atSecondStep = (session, now) => now - (windowOpenedAt.get(session) ?? -Infinity) < STEP_MS;
const SECOND = '② Open the session tab';

export const openBtn = (x) => {
  if (!x?.open?.session) return '';
  const second = x.open.window && atSecondStep(x.open.session, Date.now());
  const where = folderName(x.cwd) || 'its folder';
  const tip = second ? html`Opens ${sesName(x)} in the VS Code window of ${where}, which the last click brought forward`
    : x.open.window ? html`Brings the VS Code window of ${where} forward; a second click opens ${sesName(x)} in it (a browser opens one VS Code link per click)`
      : html`Opens ${sesName(x)} in VS Code`;
  return html`<button class="chip open-vsc" data-open-session="${x.open.session}" data-open-window="${x.open.window ?? ''}" title="${
    tip}">${second ? SECOND : '↗ Open in VS Code'}</button>`;
};

export function openInVsCode(t, go = (u) => { location.href = u; }, now = Date.now()) {
  const vs = (u) => (/^vscode:\/\//.test(u ?? '') ? u : ''); // navigate to VS Code links only, whatever the page holds
  const openSession = vs(t.dataset.openSession), openWindow = vs(t.dataset.openWindow);
  if (!openSession) return;
  if (openWindow && !atSecondStep(openSession, now)) {
    windowOpenedAt.set(openSession, now);
    go(openWindow);
    t.textContent = SECOND;
    return;
  }
  windowOpenedAt.delete(openSession);
  go(openSession);
  t.textContent = '↗ Open in VS Code';
}
export const pill = (st, label) => { const [c, i, l] = STATUS[st] ?? ['', '•',
  st ?? '—']; return html`<span class="pill ${c}"><span class="i" aria-hidden="true">${i}</span>${label ?? l}</span>`; };
export const sevBadge = (s) => html`<span class="sev ${s}" title="${s}" aria-label="${s}">${SEV[s] ?? '?'}</span>`;

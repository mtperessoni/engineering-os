// "Last 5 hours" on Now (plan 052 slice 6): the usage limit stops every project at once, so its burn is in sight where
// the work is. The numbers are the server's (quota.mjs); this file only draws them. ALR-QUOTA warns at the threshold.
import { pct, tok } from '../../../shared/format.mjs';
import { hbars } from '../charts/bars.js';
import { clock } from '../clock.js';
import { projName } from '../derive.js';
import { html } from '../html.js';
import { card, empty, href } from './parts.js';

/** One bar per project with a burn in the window, and the total against the last window that hit the limit. Nothing
 *  for a snapshot without `quota`. */
export function quotaCard(snap) {
  const q = snap?.quota;
  if (!q) return '';
  const name = (p) => p.name ?? projName(p.id);
  const rows = (snap.projects ?? []).filter((p) => p.burn_5h > 0).sort((a, b) => b.burn_5h - a.burn_5h)
    .map((p) => ({ label: name(p), value: p.burn_5h, href: href.project(p.id), tip: `${name(p)}: tokens of its sessions started in the window` }));
  const warn = q.share != null && q.share >= (snap.limits?.quotaWarn ?? 0.8);
  const against = q.hit_burn
    ? html`<span class="tag${warn ? ' warn' : ''}">${pct(q.burn, q.hit_burn)} %</span> of the ${tok(q.hit_burn)} spent in the window that hit the limit (${clock(q.hit_at)})`
    : 'no window on record hit the limit yet';
  const head = html`<p class="hint quota-line">${tok(q.burn)} tokens · ${against}. Approximate: each session counts at its start.</p>`;
  return card(`Last ${q.window_h} hours`, rows.length ? html`${head}${hbars(rows)}` : empty(`No session started in the last ${q.window_h} hours.`),
    { flush: true, hint: 'usage per project' });
}

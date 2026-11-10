// Where the tokens went and what of engineering-os the work used (plan 010 slices 7-9, PRD CKP-ANA-07 to 11): the
// session audit card, the task tokens card and the Analytics "Engineering OS" tab. Pure: they read what api.js keeps
// in the UI state and return markup.
import { cut, dur, pct, plural, tok } from '../../../shared/format.mjs';
import { ms } from '../../../shared/time.mjs';
import { table } from '../../../shared/vocab.mjs';
import { hbars, niceMax } from '../charts/bars.js';
import { ago, clock } from '../clock.js';
import { pbName, projSlug } from '../derive.js';
import { html } from '../html.js';
import { S, shown } from '../state.js';
import { card, empty, href, kpi, pageOf, reveal, tipAttr } from './parts.js';

const KIND_NAME = table({ playbook: 'Playbook', rule: 'Rule', knowledge: 'Knowledge', tool: 'Core command' });
const MARK_COLOR = table({ compaction: 'var(--critical)', skill: 'var(--s3)', agent: 'var(--s2)' });
const loadBtn = (attr, value, label) => html`<button class="chip" data-${attr}="${value}">${label}</button>`;

/** The context sent on each API call over a session, with compactions, skills and subagent launches marked. */
export function contextCurve(curve, marks = [], window = null) {
  if (!curve?.length) return empty('No API call recorded.');
  const W = 960, H = 200, L = 52, B = 22, T = 10, R = 8;
  const t0 = ms(curve[0].ts), t1 = Math.max(ms(curve.at(-1).ts), t0 + 1);
  const peak = Math.max(...curve.map((p) => p.ctx));
  const max = niceMax(Math.max(peak, window && window < 3 * peak ? window : 0));
  const x = (t) => (L + ((W - L - R) * (ms(t) - t0)) / (t1 - t0)).toFixed(1);
  const y = (v) => (T + (H - T - B) * (1 - v / max)).toFixed(1);
  const grid = [0, 1, 2, 3, 4].map((i) => { const v = (max / 4) * i; return html`<line class="${i ? 'grid-line' : 'base'}" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${Number(y(v)) + 4}" text-anchor="end">${tok(v)}</text>`; });
  const win = window && window <= max ? html`<line x1="${L}" x2="${W - R}" y1="${y(window)}" y2="${y(window)}" stroke="var(--critical)" stroke-dasharray="4 4"/><text x="${W - R}" y="${Number(y(window)) - 4}" text-anchor="end">window ${tok(window)}</text>` : '';
  const line = html`<polyline fill="none" stroke="var(--s1)" stroke-width="2" points="${curve.map((p) => `${x(p.ts)},${y(p.ctx)}`).join(' ')}"/>`;
  const ticks = marks.filter((m) => ms(m.ts) >= t0 && ms(m.ts) <= t1).map((m) => html`<line class="cc-mark" x1="${x(m.ts)}" x2="${x(m.ts)}" y1="${T}" y2="${H - B}" stroke="${MARK_COLOR[m.kind] ?? 'var(--muted)'}" ${tipAttr([m.label, `${m.kind} · ${clock(m.ts)}`])}/>`);
  const ends = html`<text x="${L}" y="${H - 6}">${clock(curve[0].ts)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${clock(curve.at(-1).ts)}</text>`;
  const legend = html`<div class="legend"><span><i style="background:var(--s1)"></i>context sent on each call</span><span><i style="background:var(--critical)"></i>compaction</span><span><i style="background:var(--s2)"></i>subagent launched</span><span><i style="background:var(--s3)"></i>skill</span></div>`;
  return html`${legend}<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Context size over the session">${grid}${win}${line}${ticks}${ends}</svg>`;
}

/** The session page's audit card (CKP-ANA-08): read from the transcript when asked; a long one takes a few seconds. */
export function auditCard(x) {
  const a = S.audits.get(x.id);
  const head = 'Where the tokens went';
  if (!a) return card(head, html`<p class="say">Read from the session's transcript: the context over time, what each new token came from, the largest tool results, cache rewrites after a pause and each subagent's cost.</p>${loadBtn('audit', x.id, 'Read the transcript')}`);
  if (a.loading) return card(head, empty('Reading the transcript…'));
  if (a.error) return card(head, html`<div class="notice">${a.error}</div>${loadBtn('audit', x.id, 'Try again')}`);
  const fact = (v, l) => html`<div class="fact"><b>${v}</b>${l}</div>`;
  const facts = html`<div class="facts mb-14">${fact(tok(a.totals.new), 'new tokens')}${fact(tok(a.totals.reread), 'context re-read')}${fact(tok(a.peak), 'peak context')}${fact(a.totals.messages, 'API calls')}${fact(a.agents.length, plural(a.agents.length, 'subagent').replace(/^\d+ /, ''))}${fact(a.rewrites.length, 'cache rewrites')}</div>`;
  const causes = hbars(a.by_cause.slice(0, 12).map((c) => ({ label: c.cause, value: c.tokens, tip: `${pct(c.tokens, a.totals.new)} % of the new tokens` })));
  const top = a.top_results.length ? html`<div class="table-wrap"><table class="ana-table"><thead><tr><th>Tool</th><th>On</th><th class="num">≈ tokens</th></tr></thead><tbody>${a.top_results.map((r) => html`<tr><td>${r.tool}</td><td class="mono ws-normal break-all">${cut(r.target, 120)}</td><td class="num">${tok(r.tokens_est)}</td></tr>`)}</tbody></table></div>` : empty('No tool result.');
  const agPage = pageOf(`audit-agents-${x.id}`, a.agents.slice().sort((p, q) => q.new - p.new));
  const agents = a.agents.length ? html`<h3 class="sub-h">Subagents</h3><div class="table-wrap"><table class="ana-table"><thead><tr><th>Subagent</th><th class="num">New tokens</th><th class="num">Re-read</th><th class="num">Peak context</th></tr></thead><tbody>${agPage.items.map((g) => html`<tr><td><b>${g.type}</b><div class="sub">${g.desc ?? ''}</div></td><td class="num">${tok(g.new)}</td><td class="num">${tok(g.reread)}</td><td class="num">${tok(g.peak)}</td></tr>`)}</tbody></table></div>${agPage.pager}` : '';
  const rewrites = a.rewrites.length ? html`<h3 class="sub-h">Cache rewrites after a pause</h3><div class="list">${a.rewrites.map((r) => html`<div class="row"><div class="main"><div class="title">${tok(r.tokens)} written to the cache again</div><div class="meta"><span>after ${dur(r.idle_min)} without a call</span><span class="sep">${clock(r.ts)}</span></div></div></div>`)}</div>` : '';
  return card(head, html`${facts}${contextCurve(a.curve, a.marks, a.window)}
    <div class="grid g-2 mt-14"><div><h3 class="sub-h">New tokens by cause</h3>${causes}</div><div><h3 class="sub-h">Largest tool results</h3>${top}</div></div>
    ${rewrites}${agents}
    <p class="say muted mt-12">Causes follow the transcript's order: a cache write is put on the tool results that arrived just before it, shared by their size. "≈ tokens" are characters ÷ 4.</p>`);
}

/** The views of a ticket (plan 037 slice 4, CKP-ANA-13): its overview, its stations on a clock, its pull request (only when its
 *  pipeline has one), its sessions as a chat and what it cost. Each its own address: #/t, #/ch, #/tl, #/pr, #/c. */
const tabHref = (prefix) => (project, subject) => `#/${prefix}/${encodeURIComponent(projSlug(project))}/${encodeURIComponent(subject)}`;
export const costHref = tabHref('c');
const TICKET_TABS = [['story', 't', 'Overview'], ['chat', 'ch', 'Chat'], ['timeline', 'tl', 'Timeline'], ['pr', 'pr', 'Pull request'], ['cost', 'c', 'Cost and effort']];
export const ticketTabs = (project, subject, on) => {
  const row = S.snap?.subjects?.find((x) => x.project === project && x.subject === subject);
  const hasPr = row?.delivery?.stations?.some((x) => x.key === 'pr') ?? true;
  const tabs = TICKET_TABS.filter(([k]) => k !== 'pr' || hasPr || on === 'pr');
  return html`<nav class="ana-tabs mt-14" aria-label="Ticket views">${tabs.map(([k, prefix, word]) => html`<a href="${tabHref(prefix)(project, subject)}" class="${on === k ? 'on' : ''}"${on === k ? html` aria-current="page"` : ''}>${word}</a>`)}</nav>`;
};

/** Why a ticket cost what it did (CKP-ANA-07, 13), read from the transcripts of all its sessions on request: new tokens
 *  by cause, the largest tool results, what of engineering-os the work used, and per playbook phase. */
export function taskTokensCard(row) {
  const key = `${row.project}/${row.subject}`;
  const t = S.taskTok.get(key);
  const head = 'Why it cost what it did';
  if (!t) return card(head, html`<p class="say">Read from the transcripts of every session of this ticket: what each new token came from, the largest tool results, what of engineering-os the work used, and the tokens per playbook phase. A long ticket takes a few seconds.</p>${loadBtn('tasktok', key, 'Read the transcripts')}`);
  if (t.loading) return card(head, empty('Reading the transcripts…'));
  if (t.error) return card(head, html`<div class="notice">${t.error}</div>${loadBtn('tasktok', key, 'Try again')}`);
  const total = t.causes.reduce((n, c) => n + c.tokens, 0);
  const causes = t.causes.length ? hbars(t.causes.slice(0, 12).map((c) => ({ label: c.cause, value: c.tokens, tip: `${pct(c.tokens, total)} % of the new tokens read` }))) : empty('No transcript left to read.');
  const top = t.top_results.length ? html`<div class="table-wrap"><table class="ana-table"><thead><tr><th>Tool</th><th>On</th><th class="num">≈ tokens</th></tr></thead><tbody>${t.top_results.map((r) => html`<tr><td>${r.tool}</td><td class="mono ws-normal break-all">${cut(r.target, 120)}</td><td class="num">${tok(r.tokens_est)}</td></tr>`)}</tbody></table></div>` : empty('No tool result.');
  const eos = t.eos.length ? html`<div class="rchips">${t.eos.map((u) => html`<span class="rc ok" title="${`${KIND_NAME[u.kind] ?? u.kind} · ${plural(u.uses, 'use')} in ${plural(u.sessions, 'session')} · ≈ ${tok(u.tokens_est)} tokens of context`}">${u.name}</span>`)}</div>` : html`<p class="muted m-0">Nothing of engineering-os beyond the rules every session loads.</p>`;
  const phases = t.phases.length
    ? html`<div class="table-wrap"><table class="ana-table"><thead><tr><th>Phase</th><th class="num">New tokens</th><th class="num">Re-read</th><th class="num">API calls</th></tr></thead><tbody>${t.phases.map((p) => html`<tr><td>${p.title}</td><td class="num">${tok(p.new)}</td><td class="num">${tok(p.reread)}</td><td class="num">${p.messages}</td></tr>`)}</tbody></table></div>`
    : html`<p class="muted m-0">${t.run ? `No transcript of a session confirmed on its ${pbName(t.run.playbook)} run is on disk (${t.phase_coverage.scanned} of ${t.phase_coverage.linked}).` : 'No playbook run with phases: nothing to split by phase.'}</p>`;
  return card(head, html`<div class="grid g-2"><div><h3 class="sub-h">New tokens by cause</h3>${causes}</div><div><h3 class="sub-h">Largest tool results</h3>${top}</div></div>
    <div class="grid g-2 mt-14"><div><h3 class="sub-h">Engineering OS used</h3>${eos}</div><div><h3 class="sub-h">By playbook phase</h3>${phases}</div></div>
    <p class="say muted mt-12">Read from ${t.read.with_transcript} of ${plural(t.read.sessions, 'session')} (Claude Code removes old transcripts). Causes follow the transcript's order; "≈ tokens" are characters ÷ 4.</p>`, { hint: `${tok(total)} new tokens read` });
}

/** The Analytics "Engineering OS" tab (CKP-ANA-09 to 11). `e` is GET /api/eos; `groupName` names a kind of work. */
export function eosTab(e, groupName) {
  const ad = e.adoption, cov = e.coverage;
  const share = (n) => (ad.sessions ? `${pct(n, ad.sessions)} %` : '—');
  const note = html`<div class="notice">Read from the transcripts of ${plural(cov.scanned, 'session')}${cov.no_transcript ? ` (${cov.no_transcript} without one: Claude Code removes old transcripts)` : ''}. ${plural(cov.core_dev, 'session')} worked on engineering-os itself: counted apart, never in the shares below.</div>`;
  const kpis = html`<div class="grid g-kpi">
    ${kpi('Ran a playbook', share(ad.playbook), `${ad.playbook} of ${plural(ad.sessions, 'session')} outside Core`)}
    ${kpi('Consulted knowledge', share(ad.knowledge), `${ad.knowledge} of ${ad.sessions}: the Vault or Core's standards`)}
    ${kpi('Ran a Core command', share(ad.tool), `${ad.tool} of ${ad.sessions}, besides hooks`)}
    ${kpi('Rules in every session', `≈ ${tok(e.rules.tokens_est)}`, `tokens through CLAUDE.md, re-read each turn · confirmed in ${e.rules.confirmed_sessions} of ${e.rules.sessions} transcripts`)}
  </div>`;
  const kinds = ['all', 'playbook', 'knowledge', 'tool', 'rule'];
  const kind = kinds.includes(S.eosKind) ? S.eosKind : 'all';
  const list = e.assets.filter((x) => kind === 'all' || x.kind === kind);
  const { items, pager } = pageOf('eos-assets', list, 15);
  const chips = kinds.map((k) => html`<button class="chip${kind === k ? ' on' : ''}" data-ekind="${k}">${k === 'all' ? 'All' : KIND_NAME[k]}</button>`);
  const used = card('What was used', list.length ? html`<div class="table-wrap"><table class="ana-table"><thead><tr><th>What</th><th class="num">Sessions</th><th class="num">Uses</th><th class="num">≈ tokens of context</th><th class="num">Core dev sessions</th><th>Last used</th></tr></thead><tbody>${items.map((x) => html`<tr><td><span class="muted">${KIND_NAME[x.kind] ?? x.kind}</span> <b>${x.name}</b>${x.hook ? html` <span class="tag" title="runs as a Claude hook">hook: ${x.hook.join(', ')}</span>` : ''}</td><td class="num">${x.sessions}</td><td class="num">${x.uses}</td><td class="num">${tok(x.tokens_est)}</td><td class="num">${x.dev_sessions}</td><td>${x.last ? ago(x.last) : '—'}</td></tr>`)}</tbody></table></div>${pager}` : empty('Nothing of this kind was used in this range.'), { flush: true, right: chips });
  const hooks = e.hooks.length ? card('Runs as a hook', html`<div class="list">${e.hooks.map((h) => html`<div class="row"><div class="main"><div class="title mono">${h.name}</div><div class="meta"><span>on ${h.events.join(', ')}</span><span class="sep">hooks at session start and end leave no trace in a transcript: not counted above</span></div></div></div>`)}</div>`, { flush: true }) : '';
  const groups = ['playbook', 'tool', 'knowledge'].map((k) => {
    const xs = e.unused.filter((x) => x.kind === k);
    if (!xs.length) return '';
    const noun = { playbook: ['playbook', 'playbooks'], tool: ['Core command', 'Core commands'], knowledge: ['knowledge entry', 'knowledge entries'] }[k];
    return html`<div class="fold"><b>${xs.length}</b> ${noun[xs.length === 1 ? 0 : 1]} ${reveal(`eos-unused-${k}`, 'the list')}${shown(`eos-unused-${k}`) ? html`<div class="rchips mt-8">${xs.map((x) => html`<span class="rc" title="${x.dev_sessions ? `read in ${x.dev_sessions} Core development sessions` : 'not read at all'}">${x.name}</span>`)}</div>` : ''}</div>`;
  });
  const unused = card('Never used outside Core in this range', e.unused.length ? groups : empty('Everything was used.'));
  const side = (s) => html`${tok(s.median)}`;
  const rate = (r) => (r == null ? '—' : `${Math.round(100 * r)} %`);
  const cmp = e.compare.length ? html`<div class="table-wrap"><table class="ana-table"><thead><tr><th>Kind of work</th><th>Used</th><th class="num">Sessions with / without</th><th class="num">Median new tokens with / without</th><th class="num">Rework with / without</th><th></th></tr></thead><tbody>${e.compare.map((c) => html`<tr><td>${groupName(c.group)}</td><td>${c.what === 'playbook' ? 'a playbook' : 'knowledge'}</td><td class="num">${c.with.n} / ${c.without.n}</td><td class="num">${side(c.with)} / ${side(c.without)}</td><td class="num">${rate(c.with.rework)} / ${rate(c.without.rework)}</td><td>${c.enough ? html`<span class="pill ok">enough to compare</span>` : html`<span class="pill">too few to tell</span>`}</td></tr>`)}</tbody></table></div><p class="say muted mx-16">A correlation, never a cause: sessions that use a playbook may be different work. "Enough" needs 5 or more sessions on each side.</p>` : empty('No kind of work has sessions both with and without.');
  return html`${note}${kpis}${used}${hooks}${unused}${card('With and without', cmp, { flush: true })}`;
}

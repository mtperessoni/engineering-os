// Tokens: new work against context re-read, per day, project, kind and session.
import { dur, pct, tok, usd } from '../../../shared/format.mjs';
import { dayOf, lastDays } from '../../../shared/time.mjs';
import { KIND } from '../../../shared/vocab.mjs';
import { analytics } from '../api.js';
import { TOKEN_KINDS, hbars, stackedBars } from '../charts/bars.js';
import { projName, sesName, subjectTitle } from '../derive.js';
import { html } from '../html.js';
import { S } from '../state.js';
import { card, empty, href, kpi, link } from '../ui/parts.js';
import { insightsTabs } from './analytics.js';

export async function viewTokens() {
  const s = S.snap;
  const days = lastDays(S.range);
  // The same sessions as the other Insights tabs: no eval, none without work.
  const ses = s.sessions.filter((x) => days.includes(dayOf(x.started)) && !x.eval && (x.turns || x.tokens_total));
  const a = await analytics(S.range);
  const withSplit = ses.filter((x) => x.tokens_by);
  const fresh = withSplit.reduce((n, x) => n + x.tokens_new, 0);
  const reads = withSplit.reduce((n, x) => n + x.tokens_by.cache_read, 0);
  const out = withSplit.reduce((n, x) => n + x.tokens_by.out, 0);
  const total = ses.reduce((n, x) => n + x.tokens_total, 0);
  const agentsT = ses.reduce((n, x) => n + x.tokens_agents, 0);
  const active = ses.reduce((n, x) => n + x.active_min, 0);
  // Colour follows the project (alphabetical order of every project with sessions), never its rank; past six: Other.
  const order = [...new Set(s.sessions.map((x) => x.project))].sort();
  const COLORS = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)'];
  const keyOf = (p) => (order.indexOf(p) < 6 ? p : 'other');
  // Each message on the day it ran, as the server counts it: the page's sessions do not carry their messages.
  const rows = a.daily.map((d) => { const values = {}; for (const [p, n] of Object.entries(d.by_project ?? {})) values[keyOf(p)] = (values[keyOf(p)] ?? 0) + n; return { label: d.day.slice(5), values }; });
  const series = [...order.slice(0, 6).map((p, i) => ({ key: p, name: projName(p), color: COLORS[i] })), ...(order.length > 6 ? [{ key: 'other',
    name: 'Other', color: 'var(--muted)' }] : [])].filter((sr) => rows.some((r) => r.values[sr.key]));
  const top = withSplit.slice().sort((a, b) => b.tokens_new - a.tokens_new).slice(0, 10).map((x) => { const row = s.subjects.find((r) => r.project === x.project && r.subject === x.subject); return { label: `${subjectTitle(row ?? x)} · ${sesName(x)}`, value: x.tokens_new, href: href.session(x.id), tip: projName(x.project) }; });
  const byProject = (() => { const m = new Map(); for (const x of withSplit) m.set(projName(x.project),
    (m.get(projName(x.project)) ?? 0) + x.tokens_new); return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value })); })();
  const byKind = (() => { const m = new Map(); for (const x of withSplit) { const row = s.subjects.find((r) => r.project === x.project && r.subject === x.subject); const k = (KIND[row?.kind ?? 'adhoc'] ?? KIND.adhoc)[0]; m.set(k, (m.get(k) ?? 0) + x.tokens_new); } return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value })); })();
  const agents = ses.flatMap((x) => x.agents.filter((a) => a.tokens).map((a) => ({ ...a, session: x }))).sort((a, b) => b.tokens - a.tokens).slice(0, 8);
  const chip = (n, l) => html`<button class="chip${S.range === n ? ' on' : ''}" data-range="${n}">${l}</button>`;
  return html`
    <div class="page-head"><div><h1>Tokens</h1><div class="sub">Real numbers from the API's usage on every message, counted once per message. New work (input, output, context written to cache) is shown apart from the context re-read from cache on each turn.</div></div><div class="actions filters">${chip(1, 'Today')}${chip(7, '7 days')}${chip(14, '14 days')}</div></div>
    ${insightsTabs('tokens')}
    <div class="grid g-kpi">${kpi('Estimated cost', usd(a.kpis.current.cost_usd), `at list price, not a bill${a.coverage.no_cost ? ` · ${a.coverage.no_cost} of ${a.sessions.length} sessions without a full cost` : ''}`)}${kpi('New work', tok(fresh), `${tok(out)} of it written by the model`)}${kpi('Context re-read', tok(reads), `${pct(reads,
      fresh + reads)} % of all tokens`)}${kpi('By subagents', `${pct(agentsT, total)} %`, `${tok(agentsT)} of ${tok(total)} recorded`)}${
        kpi('New work per active hour', tok(active ? (fresh * 60) / active : 0), `${dur(active)} of session time, parallel ones each counting`)}</div>
    ${card('What each kind of token means', html`<div class="tokgrid mt-0">${TOKEN_KINDS.map(([, l,
      c, help]) => html`<div><div class="tk-h"><i style="background:${c}"></i><b>${l}</b></div><div class="tk-d">${help}</div></div>`)}</div><p class="say muted m-0 mt-12">New work = output + context written to cache + new input. The numbers are the API's own usage, counted once per message. The cost prices every kind of token, re-reads included, by each message's model; a session on a subscription is not billed this way.</p>`)}
    ${withSplit.length < ses.length ? html`<div class="notice">${
      ses.length - withSplit.length} of ${ses.length} sessions in this range have no split (their transcript is gone and the digest predates gap G1); they count only in "recorded".</div>` : ''}
    ${card('New work per day, by project', stackedBars(rows, series), { hint: `each message on the day it ran${a.earlier_new ? `, ${tok(a.earlier_new)} of it from sessions started before the range` : ''}` })}
    <div class="grid g-2">${card('Biggest sessions by new work', hbars(top), { flush: true })}<div class="grid">${card('By project', hbars(byProject),
      { flush: true })}${card('By kind of work', hbars(byKind), { flush: true })}</div></div>
    ${card('Biggest subagents', agents.length
      ? html`<div class="table-wrap"><table><thead><tr><th>Subagent</th><th>Session</th><th class="num">Tokens (all kinds)</th></tr></thead><tbody>${
        agents.map((a) => html`<tr><td><b>${a.type}</b><div class="sub">${a.desc ?? ''}</div></td><td>${link(href.session(a.session.id),
          sesName(a.session))}</td><td class="num">${tok(a.tokens)}</td></tr>`)}</tbody></table></div>` : empty('No subagent tokens in range.'),
            { flush: true, hint: 'subagent totals include their cache re-reads' })}`;
}

// A ticket's cost and effort (plan 010, PRD CKP-ANA-13): everything that ran and what it cost to get the ticket done,
// over its whole life with its branch aliases. #/c/<project>/<subject>; the ticket page and this one share two tabs.
import { cut, dur, plural, tok, usd } from '../../../shared/format.mjs';
import { taskCost } from '../api.js';
import { stackedBars } from '../charts/bars.js';
import { clock } from '../clock.js';
import { pbName, projName, sesName, subjectTitle } from '../derive.js';
import { html } from '../html.js';
import { card, empty, href, kindChip, kpi, link, pageOf, pill } from '../ui/parts.js';
import { taskTokensCard, ticketTabs } from '../ui/usage.js';
import { driverChips, groupName, outcomePill } from './analytics.js';

const COLORS = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)'];
const fact = (v, l) => html`<div class="fact"><b>${v}</b>${l}</div>`;
/** The subject row the task card keys on: the ticket's own key, also for a page opened from a branch alias. */
const rowOf = (c) => ({ project: c.project, subject: c.subject, kind: c.kind, title: c.title });

export async function viewCost(project, subject) {
  const c = await taskCost(project, subject);
  if (!c) return empty(`No subject ${subject} in ${projName(project)}.`);
  if (c.error) return html`<div class="notice">The cost of ${subject} could not be read: ${c.error}</div>`;
  const row = rowOf(c);
  const t = c.totals, r = c.rework;
  const kindOf = `${groupName(c.group).toLowerCase()} tasks finished in the last ${c.compare?.window_days ?? 90} days`;
  const ratio = c.compare?.ratio != null ? `×${c.compare.ratio >= 10 ? Math.round(c.compare.ratio) : c.compare.ratio.toFixed(1)} the median of ${kindOf} (${c.compare.n})` : c.compare?.median != null ? `median of ${kindOf}: ${tok(c.compare.median)}` : 'not compared: no finished task of its kind in the last 90 days';
  const head = html`
    <div><div class="crumbs">${link(href.project(c.project), projName(c.project))} / ${link(href.ticket(c.project, c.subject), c.subject)} / cost and effort</div>
    <div class="hero"><div class="flex-1">${kindChip(c.kind)}<h1>${c.title && c.kind === 'ticket' ? html`<span class="tkey">${c.subject}</span> ${c.title}` : subjectTitle(row)}</h1>
      <div class="meta">${c.outcome ? outcomePill(c) : ''} ${c.playbook ? html`· ${pbName(c.playbook)} ` : ''}${c.members.length > 1 ? html`· with ${plural(c.members.length - 1, 'branch', 'branches')}: ${c.members.slice(1).join(', ')}` : ''}</div></div></div></div>
    ${ticketTabs(c.project, c.subject, 'cost')}`;
  if (!t.sessions) return html`${head}${empty('No work session recorded for this ticket yet.')}`;
  const kpis = html`<div class="grid g-kpi">
      ${kpi('Estimated cost', usd(t.cost_usd), `at list price, not a bill${t.cost_missing ? ` · ${plural(t.cost_missing, 'session')} without a full cost` : ''}`)}
      ${kpi('New tokens', t.tokens_new == null ? '—' : tok(t.tokens_new), t.tokens_new == null ? 'a session has no token split' : ratio)}
      ${kpi('All tokens recorded', tok(t.tokens_total), `${t.reread == null ? 'some sessions have no token split' : `${tok(t.reread)} of it context re-read`} · ${Math.round((100 * t.agents_tokens) / Math.max(1, t.tokens_total))} % by subagents`)}
      ${kpi('Agent time', dur(t.active_min), `${plural(t.sessions, 'session')}${t.live ? ` · ${t.live} open now` : ''}${t.eval_left_out ? ` · ${plural(t.eval_left_out, 'eval session')} left out` : ''}`)}
      ${kpi('Start to finish', dur(t.lead_min), `${clock(t.started)} → ${c.outcome === 'open' ? 'still open' : clock(t.last)}${t.wait_min ? ` · ${dur(t.wait_min)} waiting for you` : ''}`)}
    </div>`;
  const effort = card('Rework and friction', html`<div class="facts mb-14">
      ${fact(html`${r.red_checks} <small>of ${r.checks}</small>`, 'red checks')}${fact(r.tool_errors, 'tool errors')}${fact(r.interrupts, 'times you stopped it')}${fact(r.denials, 'denied permissions')}
      ${fact(r.compactions, 'compactions')}${fact(r.review_rounds, 'review rounds')}${fact(r.runs, 'playbook runs')}${fact(r.backflows, 'moves back')}
      ${fact(t.owner_turns, 'messages from you')}${fact(t.agents, 'subagents')}${fact(t.commits, 'commits')}${fact(t.prs, 'PRs')}</div>
    <h3 class="sub-h">Why it cost more</h3>${driverChips(c.drivers)}`);
  // One bar per day the work ran, stacked by session (a session counts on each day its messages ran).
  const ids = [...new Set(c.daily.flatMap((d) => d.sessions.map((s) => s.id)))];
  const series = ids.map((id, i) => ({ key: id, name: cut(c.sessions.find((s) => s.id === id)?.title || id.slice(0, 8), 40), color: COLORS[i % COLORS.length] }));
  const days = card('New tokens per day', stackedBars(c.daily.map((d) => ({ label: d.day.slice(5), values: Object.fromEntries(d.sessions.map((s) => [s.id, s.tokens_new])) })), series), { hint: `${plural(c.daily.length, 'day')} with work` });
  const sessions = card('Sessions', html`<div class="table-wrap"><table class="ana-table"><thead><tr><th>Session</th><th class="num">Active</th><th class="num">New tokens</th><th class="num">Re-read</th><th class="num">Subagents</th><th class="num">Red checks</th><th class="num">Commits</th><th class="num">Your msgs</th><th>Why</th></tr></thead><tbody>${c.sessions.map((s) => html`<tr>
      <td>${link(href.session(s.id), cut(sesName(s), 60))}${s.live ? html` <span class="badge live">open</span>` : ''}<div class="sub">${clock(s.started)}${s.subject !== c.subject ? html` · on ${s.subject}` : ''}</div></td>
      <td class="num">${dur(s.active_min)}</td><td class="num">${tok(s.tokens_new)}</td><td class="num">${tok(s.reread)}</td>
      <td class="num">${s.agents}${s.agents ? html` <span class="muted">(${Math.round(100 * s.agents_share)} %)</span>` : ''}</td>
      <td class="num">${s.red_checks} <span class="muted">/ ${s.checks}</span></td><td class="num">${s.commits}</td><td class="num">${s.owner_turns}</td><td>${driverChips(s.drivers)}</td></tr>`)}</tbody></table></div>`, { flush: true, hint: 'oldest first · open a session for its own audit' });
  const ag = pageOf('cost-agents', c.agents, 10);
  const agents = c.agents.length ? card('Subagents', html`<div class="table-wrap"><table class="ana-table"><thead><tr><th>Subagent</th><th>Session</th><th>Result</th><th class="num">Minutes</th><th class="num">Tokens</th></tr></thead><tbody>${ag.items.map((g) => html`<tr><td><b>${g.type}</b><div class="sub">${g.desc ?? ''}</div></td><td>${link(href.session(g.session), cut(sesName(c.sessions.find((s) => s.id === g.session)), 40))}</td><td>${g.result ? pill(g.result) : '—'}</td><td class="num">${g.active_min ?? '—'}</td><td class="num">${g.tokens == null ? '—' : tok(g.tokens)}</td></tr>`)}</tbody></table></div>${ag.pager}`, { flush: true, hint: `${plural(c.agents.length, 'subagent')} · tokens include their re-reads` }) : '';
  const commits = c.commits.length ? card('Commits', html`<div class="list">${c.commits.map((x) => html`<div class="row"><div class="main">${x.subject ? html`<div class="title ws-normal">${x.subject}</div>` : ''}<div class="meta"><span class="mono">${x.sha}</span>${x.branch ? html`<span class="sep">${x.branch}</span>` : ''}</div></div><div class="side">${clock(x.ts)}</div></div>`)}</div>`, { flush: true }) : '';
  return html`${head}${kpis}${effort}${days}${taskTokensCard(row)}${sessions}${agents}${commits}`;
}

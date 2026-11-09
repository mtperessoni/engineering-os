// Insights, "Skills & agents" (GET /api/consumers, consumers.mjs): what consumes most, by skill or playbook and by
// subagent type, ours or not, and how the tokens flow from one to the other. Pure markup.
import { cut, pct, plural, tok } from '../../../shared/format.mjs';
import { hbars } from '../charts/bars.js';
import { sankey } from '../charts/sankey.js';
import { projName, sesName } from '../derive.js';
import { html } from '../html.js';
import { S, shown } from '../state.js';
import { card, empty, href, link, pageOf, reveal, tipAttr } from './parts.js';
import { noTokens, originTag, ownerName, ranRow } from './flow.js';

const FLOW_NODES = 7; // the largest on each side of the flow; the rest are "Other"
const sessionLink = (id) => { const x = S.snap?.sessions?.find((q) => q.id === id); return link(href.session(id), x ? sesName(x) : id.slice(0, 8)); };

/** A row of a ranking: name and origin, facts, a bar, the value, and what it opens. */
const rankRow = ({ name, origin, facts, bar, value, more, detail }) => html`<div class="cons-row"><div class="cons-top"><div class="ran-name"><b>${name}</b> ${originTag(origin)}</div><div class="ran-facts">${facts}</div>${bar}<div class="ran-val">${value}</div><div class="cons-more">${more}</div></div>${detail}</div>`;

/** One owner on the common scale: its own thread and the subagents it launched, in one bar. */
function ownerRow(o, max) {
  const key = `cons-o-${o.key}`;
  const part = (v) => `${((100 * v) / max).toFixed(2)}%`;
  const facts = [o.uses ? plural(o.uses, 'call') : '', o.nested ? `${o.nested} inside a subagent` : '', plural(o.sessions, 'session')].filter(Boolean).join(' · ');
  const tip = noTokens(o);
  const detail = shown(key) ? html`<div class="cons-detail">${o.by_agent.length ? html`<div><h4 class="cons-h">Subagents it launched</h4>${o.by_agent.slice(0, 6).map((a) => html`<div class="cons-line"><span>${a.type}</span><b>${tok(a.new)}</b></div>`)}</div>` : ''}${
    o.top.length ? html`<div><h4 class="cons-h">Sessions that spent the most</h4>${o.top.map((t) => html`<div class="cons-line"><span>${sessionLink(t.id)}</span><b>${tok(t.new)}</b></div>`)}</div>` : ''}</div>` : '';
  const bar = html`<div class="cons-bar" ${tipAttr([ownerName(o), tip])}><span class="main" style="width:${part(o.main)}"></span><span class="agents" style="width:${part(o.agents)}"></span></div>`;
  return rankRow({ name: ownerName(o), origin: o.origin, facts, bar, value: tok(o.new), more: o.new ? reveal(key, 'details') : '', detail });
}

function ownersCard(d) {
  const max = Math.max(1, ...d.owners.map((o) => o.new));
  const { items, pager } = pageOf('cons-owners', d.owners, 12);
  return card('By skill or playbook', html`<div class="legend cons-legend"><span><i class="cons-k main"></i>its own thread</span><span><i class="cons-k agents"></i>subagents it launched</span></div><div class="cons-list">${items.map((o) => ownerRow(o, max))}</div>${pager}`, { hint: 'new tokens, largest first' });
}

function agentRow(a, max) {
  const key = `cons-a-${a.type}`;
  const bar = html`<div class="cons-bar" ${tipAttr([a.type, 'Measured from its own transcript'])}><span class="main" style="width:${((100 * a.new) / max).toFixed(2)}%"></span></div>`;
  const detail = shown(key) ? html`<div class="cons-detail one">${a.top.map((t) => html`<div class="cons-line"><span>${cut(t.desc ?? 'no description', 70)} <span class="muted">in</span> ${sessionLink(t.session)}</span><b>${tok(t.new)}</b></div>`)}</div>` : '';
  return rankRow({ name: a.type, origin: a.origin, facts: `${plural(a.runs, 'run')} · ${plural(a.sessions, 'session')}`, bar, value: tok(a.new), more: reveal(key, 'the costliest'), detail });
}

function agentsCard(d) {
  const max = Math.max(1, ...d.agents.map((a) => a.new));
  const { items, pager } = pageOf('cons-agents', d.agents, 10);
  return card('By subagent type', d.agents.length ? html`<div class="cons-list">${items.map((a) => agentRow(a, max))}</div>${pager}` : empty('No subagent ran in this range.'), { hint: 'new tokens, measured' });
}

/** Where the tokens go: from each skill or playbook to its own thread or to a subagent type. */
function flowCard(d) {
  const nameOf = new Map(d.owners.map((o) => [o.key, ownerName(o)]));
  const totals = (key) => { const m = new Map(); for (const f of d.flows) m.set(f[key], (m.get(f[key]) ?? 0) + f.new); return [...m].sort((a, b) => b[1] - a[1]).map(([k]) => k); };
  const leftKeep = new Set(totals('from').slice(0, FLOW_NODES));
  const rightKeep = new Set(totals('to').slice(0, FLOW_NODES));
  const merged = new Map();
  for (const f of d.flows) {
    const from = leftKeep.has(f.from) ? nameOf.get(f.from) ?? f.from : 'Other skills';
    const to = f.to === 'main' ? 'Own thread' : rightKeep.has(f.to) ? f.to : 'Other subagents';
    const k = `${from}\n${to}`;
    merged.set(k, (merged.get(k) ?? 0) + f.new);
  }
  const links = [...merged].map(([k, value]) => { const [from, to] = k.split('\n'); return { from, to, value }; });
  const chart = sankey(links, { label: 'New tokens from each skill or playbook to its own thread or to a subagent type', fromName: 'Skill or playbook', toName: 'Spent in' });
  return chart ? card('How the tokens flow', chart, { hint: 'from what ran to where it was spent' }) : '';
}

/** The tab over the answer of GET /api/consumers. `project`: the one it is narrowed to, or nothing. */
export function consumersTab(d, project = '') {
  const head = 'What consumes most';
  if (!d || d.loading) return card(head, empty('Reading the transcripts… the first read of a range takes some seconds.'));
  if (d.error) return card(head, html`<div class="notice">${d.error}</div>`);
  if (!d.totals.new) return card(head, empty('No token recorded in this range.'));
  const none = d.owners.find((o) => o.kind === 'none');
  const top = d.owners.find((o) => o.kind !== 'none' && o.new);
  const says = [none ? `${pct(none.new, d.totals.new)} % of ${tok(d.totals.new)} new tokens ran outside any skill or playbook` : `All ${tok(d.totals.new)} new tokens ran under a skill or playbook`,
    `${pct(d.totals.agents, d.totals.new)} % went to subagents`, top ? `the costliest named one is ${ownerName(top)}, ${tok(top.new)}` : ''].filter(Boolean).join('; ');
  const cov = d.coverage;
  const byProject = !project && d.by_project.length > 1 ? card('By project', hbars(d.by_project.map((p) => ({ label: projName(p.project), value: p.new, tip: `${pct(p.new, d.totals.new)} % of the new tokens` }))), { flush: true, hint: 'new tokens' }) : '';
  const mcpMax = Math.max(1, ...d.mcp.map((m) => m.uses));
  const mcp = d.mcp.length ? card('MCP servers', html`<div class="ran-list">${d.mcp.map((m) => ranRow({ name: m.server, origin: null, facts: `≈ ${tok(m.tokens_est)} in its answers · ${plural(m.sessions, 'session')}`, value: m.uses, max: mcpMax, shownValue: plural(m.uses, 'call'), tip: 'Calls, not tokens: what its answers weigh is an estimate (characters ÷ 4), and they are inside the tokens above' }))}</div>`, { hint: 'calls' }) : '';
  return html`<div class="card cons-says"><p class="say">${says}.</p></div>
    ${ownersCard(d)}${agentsCard(d)}${flowCard(d)}
    <div class="grid g-2">${byProject}${mcp}</div>
    <p class="say muted note">A subagent's tokens are measured; it counts for what launched it. A skill's own tokens are by time: from its call until the next skill or your next message. A playbook's, while its run is open. So every new token has one owner.${cov.missing ? ` ${plural(cov.missing, 'session')} of ${cov.sessions} left no transcript: not counted.` : ''} New tokens are input, output and cache writes, not the context re-read.</p>`;
}

// How a ticket ran (GET /api/ticket-flow, consumers.mjs): a row per session, what its tokens went to and the subagents it
// launched; a click opens its lane on a time axis, with blocks by skill or playbook, a branch per subagent, its gates, commits
// and compactions; then all that ran, ours or not. Each opened run shows the same chart for itself. Pure markup; long pauses
// are squeezed by shared/flow.mjs.
import { cut, dur, plural, tok } from '../../../shared/format.mjs';
import { flowAxis } from '../../../shared/flow.mjs';
import { ORIGIN } from '../../../shared/vocab.mjs';
import { clock } from '../clock.js';
import { pbName, sesName } from '../derive.js';
import { html } from '../html.js';
import { S, shown } from '../state.js';
import { card, empty, href, tipAttr } from './parts.js';

const AGENTS_SHOWN = 8; // subagents drawn per lane, the costliest; the rest are counted
const ROW = 20; // the height of a subagent's row, as in css/flow.css
const LABEL_FROM = 7; // a block this wide, in % of the axis, can hold its name
// Six series colours, then the same six darkened toward the ink, so a ticket with many skills repeats none soon.
const BASE = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)'];
const COLORS = [...BASE, ...BASE.map((c) => `color-mix(in srgb, ${c} 58%, var(--ink))`)];
const NO_OWNER = 'var(--axis)';
const ONE_CLOCK = 'flow-one-clock'; // the ticket's chart, all sessions on one time axis
const LANE_AXIS = { gapMin: 10, gapPct: 2, gapsMaxPct: 20 };
const SHARED_AXIS = { gapMin: 30, gapPct: 1.5, gapsMaxPct: 15 };
const when = (t) => clock(new Date(t).toISOString());
const span = (from, to) => (to - from >= 60000 ? `${when(from)} to ${when(to)}` : when(from));
const pctOf = (v) => `${v.toFixed(2)}%`;

/** A skill or playbook by the name the owner knows it; no owner, in words. */
export const ownerName = (o) => (o.kind === 'none' ? 'No skill' : o.kind === 'playbook' ? pbName(o.name) : o.name);
/** Its origin as a tag; ours stands out, since the question is what ran beyond ours. */
export const originTag = (origin) => (origin ? html`<span class="tag org-${origin}" title="${ORIGIN[origin]?.[1] ?? ''}">${ORIGIN[origin]?.[0] ?? origin}</span>` : '');

/** A colour per skill or playbook, by name, playbooks first; the same in the ticket's chart and in each of its runs. */
function colorsOf(flow) {
  const list = (flow.used?.owners ?? []).filter((o) => o.kind !== 'none').sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'playbook' ? -1 : 1));
  return new Map(list.map((o, i) => [o.key, COLORS[i % COLORS.length]]));
}
const nameOfKey = (flow, key) => { const o = (flow.used?.owners ?? []).find((x) => x.key === key); return o ? ownerName(o) : 'No skill'; };

/** The flow of one run: what its window holds, by the run each block and subagent belongs to. */
export function ofRun(flow, runId) {
  const lanes = (flow.lanes ?? []).map((l) => {
    const segments = l.segments.filter((s) => s.run === runId);
    const agents = l.agents.filter((a) => a.run === runId);
    const times = [...segments.flatMap((s) => [s.from, s.to]), ...agents.flatMap((a) => [a.from, a.to])];
    const from = Math.min(...times), to = Math.max(...times);
    return { ...l, segments, agents, new: [...segments, ...agents].reduce((n, x) => n + x.new, 0), marks: times.length ? l.marks.filter((m) => m.run === runId || (!m.run && m.t >= from && m.t <= to)) : [] };
  });
  return { ...flow, lanes: lanes.filter((l) => l.segments.length || l.agents.length) };
}

function segment(s, id, axis, colors) {
  const l = axis.x(s.from), w = Math.max(axis.x(s.to) - l, 0.4);
  const name = ownerName(s);
  const tip = [`${name}${s.origin ? ` (${ORIGIN[s.origin]?.[0] ?? s.origin})` : ''}`, span(s.from, s.to), `${tok(s.new)} new tokens · ${plural(s.calls, 'call')}`].join('\n');
  return html`<a class="flow-seg${s.kind === 'none' ? ' none' : ''}" href="${href.session(id)}" tabindex="-1" aria-label="${tip}" data-tip="${tip}" style="left:${pctOf(l)};width:${pctOf(w)};--c:${colors.get(s.key) ?? NO_OWNER}">${w >= LABEL_FROM && s.kind !== 'none' ? name : ''}</a>`;
}

function agentRow(a, i, id, axis, colors, flow) {
  const l = axis.x(a.from), w = Math.max(axis.x(a.to) - l, 0.6);
  const color = colors.get(a.owner) ?? NO_OWNER;
  const says = `${a.type}${a.desc ? ` · ${cut(a.desc, 42)}` : ''} · ${tok(a.new)}`;
  const tip = [`${a.type} (${ORIGIN[a.origin]?.[0] ?? a.origin})`, a.desc, span(a.from, a.to), `${tok(a.new)} new tokens · ${plural(a.calls, 'call')}`, `launched from ${nameOfKey(flow, a.owner)}`, a.skills?.length ? `ran ${a.skills.join(', ')}` : ''].filter(Boolean).join('\n');
  // The label takes the wider side of its bar, and never more than that side.
  const flip = l > 100 - l - w;
  const place = flip ? `right:calc(${pctOf(100 - l)} + 6px);max-width:calc(${pctOf(l)} - 6px)` : `left:calc(${pctOf(l + w)} + 6px);max-width:calc(${pctOf(100 - l - w)} - 6px)`;
  return html`<div class="flow-sub"><span class="flow-fork" style="left:${pctOf(l)};height:${(i + 1) * ROW}px;--c:${color}"></span><a class="flow-agent" href="${href.session(id)}" tabindex="-1" aria-label="${tip}" data-tip="${tip}" style="left:${pctOf(l)};width:${pctOf(w)};--c:${color}"></a><span class="flow-says${flip ? ' flip' : ''}" style="${place}">${says}</span></div>`;
}

const MARK_WORD = { gate: '◆', commit: '●', compaction: '✂' };
function mark(m, axis) {
  const tip = [m.kind === 'gate' ? `Gate ${m.label}${m.result ? `: ${m.result}` : ''}` : m.kind === 'commit' ? `Commit ${m.label}` : 'Context compacted', when(m.t)].join('\n');
  return html`<span class="flow-mark ${m.kind}${m.result === 'fail' ? ' bad' : ''}" style="left:${pctOf(axis.x(m.t))}" data-tip="${tip}">${MARK_WORD[m.kind] ?? '•'}</span>`;
}

const spansOf = (l) => [...l.segments, ...l.agents, ...l.marks.map((m) => ({ from: m.t, to: m.t }))];
const pauses = (axis) => axis.gaps.map((g) => html`<span class="flow-gap" style="left:${pctOf(g.at)};width:${pctOf(g.width)}" data-tip="${`${dur(g.minutes)} with nothing running\nsqueezed, so the work stays readable`}"></span>`);

/** One session. `own`: it has its own axis, so it fills the width, and says when it ran. */
function lane(l, axis, colors, flow, own = false) {
  const x = S.snap?.sessions?.find((q) => q.id === l.id);
  const name = x ? sesName(x) : l.id.slice(0, 8);
  const title = html`<a class="flow-name" href="${href.session(l.id)}">${name}</a>`;
  if (l.missing) return html`<div class="flow-lane"><div class="flow-head">${title}<span class="muted">its transcript is gone: Claude Code removes old ones</span></div></div>`;
  const shown = [...l.agents].sort((a, b) => b.new - a.new).slice(0, AGENTS_SHOWN).sort((a, b) => a.from - b.from);
  const hidden = l.agents.filter((a) => !shown.includes(a));
  const ran = own && axis.blocks.length ? span(axis.blocks[0].from, axis.blocks.at(-1).to) : '';
  const facts = [ran, `${tok(l.new)} new tokens`, l.agents.length ? plural(l.agents.length, 'subagent') : ''].filter(Boolean).join(' · ');
  return html`<div class="flow-lane"><div class="flow-head">${title}<span class="flow-facts">${facts}</span></div>
    <div class="flow-main">${own ? pauses(axis) : ''}${l.segments.map((s) => segment(s, l.id, axis, colors))}${l.marks.map((m) => mark(m, axis))}</div>
    ${shown.map((a, i) => agentRow(a, i, l.id, axis, colors, flow))}
    ${hidden.length ? html`<div class="flow-rest">and ${plural(hidden.length, 'smaller subagent')}, ${tok(hidden.reduce((n, a) => n + a.new, 0))} new tokens</div>` : ''}</div>`;
}

/** The chart over the given lanes: each on its own axis, so a session fills the width (`fit`), or all on one clock, which
 *  shows what ran at the same time. */
function chart(lanes, colors, flow, { fit = false } = {}) {
  const drawn = lanes.filter((l) => !l.missing);
  const said = drawn.map((l) => `${S.snap?.sessions?.find((q) => q.id === l.id)?.title ?? l.id.slice(0, 8)}: ${[...new Set(l.segments.filter((s) => s.kind !== 'none').map(ownerName))].join(', ') || 'no skill'}${l.agents.length ? `, ${plural(l.agents.length, 'subagent')}` : ''}`).join('; ');
  const label = `How it ran: ${said}`;
  if (fit) return html`<div class="flow fit" role="group" aria-label="${label}"><div class="flow-body">${lanes.map((l) => lane(l, flowAxis(l.missing ? [] : spansOf(l), LANE_AXIS), colors, flow, true))}</div></div>`;
  const axis = flowAxis(drawn.flatMap(spansOf), SHARED_AXIS);
  let last = -100;
  const labels = axis.blocks.filter((b) => { if (b.at - last < 30 || b.at > 70) return false; last = b.at; return true; });
  return html`<div class="flow" role="group" aria-label="${label}">
    <div class="flow-axis">${labels.map((b) => html`<span class="flow-tick" style="left:${pctOf(b.at)}">${when(b.from)}</span>`)}</div>
    <div class="flow-body">${pauses(axis)}${lanes.map((l) => lane(l, axis, colors, flow))}</div>
  </div>`;
}

/** Who has a colour in these lanes, and what the marks mean. */
function legend(lanes, colors, flow) {
  const keys = new Set(lanes.flatMap((l) => [...l.segments.map((s) => s.key), ...l.agents.map((a) => a.owner)]));
  const rows = (flow.used?.owners ?? []).filter((o) => keys.has(o.key));
  const kinds = new Set(lanes.flatMap((l) => l.marks.map((m) => m.kind)));
  return html`<div class="legend flow-legend">${rows.map((o) => html`<span title="${o.origin ? ORIGIN[o.origin]?.[1] ?? '' : 'Outside any skill or playbook'}"><i style="background:${colors.get(o.key) ?? NO_OWNER}"></i>${ownerName(o)}${o.origin === 'ours' ? ' (ours)' : ''}</span>`)}${
    [...kinds].sort().map((k) => html`<span class="flow-key"><b>${MARK_WORD[k] ?? '•'}</b>${k}</span>`)}</div>`;
}

/** One line of what ran: its name and origin, its facts, its weight on the common scale. */
export function ranRow({ name, origin, facts, value, max, tip, shownValue }) {
  const w = max ? (100 * value) / max : 0;
  return html`<div class="ran-row" ${tipAttr([name, tip])}><div class="ran-name"><b>${name}</b> ${originTag(origin)}</div><div class="ran-facts">${facts}</div><div class="ran-bar"><span style="width:${pctOf(Math.max(value ? 0.5 : 0, w))}"></span></div><div class="ran-val">${shownValue ?? tok(value)}</div></div>`;
}

/** What a row's tokens are, or why it has none. */
export const noTokens = (o) => (o.new ? `${tok(o.main)} in its own thread, ${tok(o.agents)} in subagents it launched` : o.nested ? "It ran inside a subagent: its tokens are the subagent's" : 'Called, but no token fell in its turn');

/** All that ran on the ticket: playbooks and skills, subagents, MCP servers. Tokens of the first two on one scale. */
function usedList(used) {
  const owners = used.owners.filter((o) => o.kind !== 'none');
  const none = used.owners.find((o) => o.kind === 'none');
  const max = Math.max(1, ...used.owners.map((o) => o.new), ...used.agents.map((a) => a.new));
  const uses = (o) => [o.uses ? plural(o.uses, 'call') : '', o.nested ? `${o.nested} inside a subagent` : '', plural(o.sessions, 'session')].filter(Boolean).join(' · ');
  const skills = owners.length || none ? html`<h3 class="sub-h">Playbooks and skills</h3><div class="ran-list">${[...owners.map((o) => ranRow({ name: ownerName(o), origin: o.origin, facts: uses(o), value: o.new, max, tip: noTokens(o) })),
    ...(none ? [ranRow({ name: 'No skill', origin: null, facts: plural(none.sessions, 'session'), value: none.new, max, tip: `Outside any skill or playbook: ${tok(none.main)} in the session itself, ${tok(none.agents)} in subagents` })] : [])]}</div>` : '';
  const agents = used.agents.length ? html`<h3 class="sub-h">Subagents</h3><div class="ran-list">${used.agents.map((a) => ranRow({ name: a.type, origin: a.origin, facts: `${plural(a.runs, 'run')} · ${plural(a.sessions, 'session')}`, value: a.new, max, tip: a.top.map((t) => `${tok(t.new)}: ${t.desc ?? 'no description'}`).join('\n') }))}</div>` : '';
  const mcpMax = Math.max(1, ...used.mcp.map((m) => m.uses));
  const mcp = used.mcp.length ? html`<h3 class="sub-h">MCP servers</h3><div class="ran-list">${used.mcp.map((m) => ranRow({ name: m.server, origin: null, facts: `≈ ${tok(m.tokens_est)} in its answers · ${plural(m.sessions, 'session')}`, value: m.uses, max: mcpMax, shownValue: plural(m.uses, 'call'), tip: 'Calls, not tokens: what its answers weigh is an estimate (characters ÷ 4), and they are inside the tokens above' }))}</div>` : '';
  return html`${skills}${agents}${mcp}`;
}

/** A session in one row: its share of the ticket's tokens as a bar, by what they went to; the subagents it launched. A
 *  click opens its lane. */
function sessionRow(l, colors, flow, max) {
  const x = S.snap?.sessions?.find((q) => q.id === l.id);
  const name = x ? sesName(x) : l.id.slice(0, 8);
  const key = `flow-lane-${l.id}`;
  if (l.missing) return html`<div class="frow gone"><div class="frow-head"><a class="flow-name" href="${href.session(l.id)}">${name}</a><span class="muted">its transcript is gone: Claude Code removes old ones</span></div></div>`;
  const parts = new Map();
  for (const s of l.segments) parts.set(s.key, (parts.get(s.key) ?? 0) + s.new);
  for (const a of l.agents) parts.set(a.owner, (parts.get(a.owner) ?? 0) + a.new);
  const total = [...parts.values()].reduce((n, v) => n + v, 0);
  const open = shown(key);
  const spans = spansOf(l);
  const from = Math.min(...spans.map((s) => s.from));
  const agents = [...new Map(l.agents.map((a) => [a.type, l.agents.filter((b) => b.type === a.type)])).entries()];
  return html`<div class="frow${open ? ' open' : ''}">
    <button class="frow-head" data-show="${key}" aria-expanded="${String(open)}"><span class="ritem-chev" aria-hidden="true">${open ? '▾' : '▸'}</span><span class="frow-name">${name}</span><span class="frow-when">${Number.isFinite(from) ? when(from) : ''}</span>
      <span class="frow-track"><span class="frow-bar" style="width:${pctOf(max ? (100 * total) / max : 0)}">${[...parts].map(([k, v]) => html`<span style="width:${pctOf(total ? (100 * v) / total : 0)};background:${colors.get(k) ?? NO_OWNER}" data-tip="${nameOfKey(flow, k)}\n${tok(v)} new tokens"></span>`)}</span></span><span class="frow-tok">${tok(total)}</span></button>
    ${agents.length ? html`<div class="frow-agents">${agents.map(([type, list]) => html`<span class="ov-chip agent" data-tip="${list.map((a) => `${tok(a.new)}: ${a.desc ?? 'no description'}`).join('\n')}">${type}${list.length > 1 ? ` ×${list.length}` : ''}</span>`)}</div>` : ''}
    ${open ? html`<div class="frow-lane">${lane(l, flowAxis(spansOf(l), LANE_AXIS), colors, flow, true)}</div>` : ''}
  </div>`;
}

/** The sessions in rows, oldest first, on one scale of tokens. */
function sessionRows(lanes, colors, flow) {
  const totals = lanes.filter((l) => !l.missing).map((l) => [...l.segments, ...l.agents].reduce((n, s) => n + s.new, 0));
  const max = Math.max(1, ...totals);
  return html`<div class="frows">${lanes.map((l) => sessionRow(l, colors, flow, max))}</div>`;
}

/** The ticket's card: its sessions in rows, then all that ran. */
export function flowCard(flow) {
  const head = 'How it ran';
  if (!flow || flow.loading) return card(head, empty('Reading the transcripts…'), { cls: 'flow-card' });
  if (flow.error) return card(head, html`<div class="notice">${flow.error}</div>`, { cls: 'flow-card' });
  if (!flow.lanes?.length) return '';
  const colors = colorsOf(flow);
  const beyond = (rows, kind) => { const n = rows.filter((r) => r.origin !== 'ours').length; return n ? `${n} ${kind}${n === 1 ? '' : 's'}` : ''; };
  const others = [beyond(flow.used.owners.filter((o) => o.kind !== 'none'), 'skill'), beyond(flow.used.agents, 'subagent'), flow.used.mcp.length ? `${flow.used.mcp.length} MCP server${flow.used.mcp.length === 1 ? '' : 's'}` : ''].filter(Boolean).join(', ');
  const hint = others ? `beyond our playbooks: ${others}` : 'only our playbooks ran';
  const note = html`<p class="say muted note">Read from ${flow.read.with_transcript} of ${plural(flow.read.sessions, 'session')}. A subagent's tokens are measured. A skill's are by time: from its call until the next skill or your next message; a playbook's, while its run is open. A subagent counts for what launched it.</p>`;
  const oneClock = shown(ONE_CLOCK);
  const toggle = flow.lanes.length > 1 ? html`<button class="chip${oneClock ? ' on' : ''}" data-show="${ONE_CLOCK}" aria-pressed="${String(oneClock)}" title="All sessions on one time axis: shows what ran at the same time">One clock</button>` : '';
  return card(head, html`${legend(flow.lanes, colors, flow)}${oneClock ? chart(flow.lanes, colors, flow) : sessionRows(flow.lanes, colors, flow)}${usedList(flow.used)}${note}`, { hint, right: toggle, cls: 'flow-card' });
}

/** The same chart for one opened run; nothing while it is read or when no transcript covers its window. */
export function runFlow(flow, runId) {
  if (!flow?.lanes?.length) return '';
  const own = ofRun(flow, runId);
  if (!own.lanes.length) return '';
  const colors = colorsOf(flow);
  return html`<h3 class="sub-h">How this run flowed</h3>${legend(own.lanes, colors, flow)}${chart(own.lanes, colors, flow)}`;
}

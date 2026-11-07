// cockpit session audit (plan 010 slices 7 and 8, PRD CKP-ANA-07 and 08): where a session's tokens went, from its
// scanned transcript (transcript.mjs). Pure functions: no file, no clock. The causes are read from the order of the
// transcript (what arrived before each API call), so they are attributions, said as such on the page.
import { ms } from './shared/time.mjs';

export const AUDIT = {
  curveMax: 240, // points of the context curve sent to the page (each keeps the largest context of its stretch)
  topResults: 10, // the tool results that grew the context most
  idleMin: 5, // a gap this long before an API call…
  rewriteShare: 0.5, // …that writes at least this share of the context to the cache again…
  rewriteMin: 10_000, // …and at least this many tokens, is a cache rewrite after idle
  charsPerToken: 4, // estimate for a tool result's size in tokens (the transcript keeps characters, not tokens)
};
export const CAUSE = { start: 'your messages and instructions', output: 'model output', input: 'uncached input', idle: 'cache rewrite after idle', compaction: 'compaction' };

const fresh = (m) => m.in + m.out + m.cw;

/** The context curve: at most AUDIT.curveMax points, each the largest context of its stretch, so the peak survives. */
function curveOf(messages) {
  const pts = messages.map((m) => ({ ts: m.ts, ctx: m.ctx }));
  if (pts.length <= AUDIT.curveMax) return pts;
  const size = Math.ceil(pts.length / AUDIT.curveMax);
  const out = [];
  for (let i = 0; i < pts.length; i += size) out.push(pts.slice(i, i + size).reduce((a, b) => (b.ctx > a.ctx ? b : a)));
  return out;
}

/**
 * The audit of one scanned transcript ({ main, agents }, from scanTranscript): totals (main session and subagents),
 * the context curve with compactions, skills and subagent launches marked, new tokens by cause, the largest tool
 * results, the cache rewrites after an idle gap and the cost of each subagent. Every new token is in exactly one cause.
 */
export function sessionAudit(t, { window = null } = {}) {
  const main = t.main;
  const calls = new Map(main.calls.map((c) => [c.id, c]));
  const cause = new Map();
  const add = (k, n) => { if (n) cause.set(k, (cause.get(k) ?? 0) + n); };
  const rewrites = [];
  let prev = null;
  for (const m of main.messages) {
    add(CAUSE.input, m.in);
    add(CAUSE.output, m.out);
    const idle = prev ? Math.round((ms(m.ts) - ms(prev.ts)) / 60000) : 0;
    if (prev && idle >= AUDIT.idleMin && m.cw >= AUDIT.rewriteShare * m.ctx && m.cw >= AUDIT.rewriteMin) {
      add(CAUSE.idle, m.cw);
      rewrites.push({ ts: m.ts, idle_min: idle, tokens: m.cw, ctx: m.ctx });
    } else if (m.compacted) add(CAUSE.compaction, m.cw);
    else if (m.after.length) {
      // The cache write follows the tool results that arrived before it: shared out by their size.
      const got = m.after.map((id) => calls.get(id)).filter(Boolean);
      const total = got.reduce((n, c) => n + c.chars, 0);
      let left = m.cw;
      // Rounded down, the last one takes what is left: never a negative share, and the shares add up to the write.
      got.forEach((c, i) => { const part = i === got.length - 1 ? left : Math.floor(total ? (m.cw * c.chars) / total : m.cw / got.length); add(c.name, part); left -= part; });
    } else add(CAUSE.start, m.cw);
    prev = m;
  }
  const agents = t.agents.map((a) => ({
    type: a.type, desc: a.desc, model: a.model, messages: a.scan.messages.length,
    new: a.scan.messages.reduce((n, m) => n + fresh(m), 0), reread: a.scan.messages.reduce((n, m) => n + m.cr, 0),
    peak: Math.max(0, ...a.scan.messages.map((m) => m.ctx)),
  }));
  for (const a of agents) add(`subagent: ${a.type}`, a.new);
  const marks = [
    ...main.compactions.map((c) => ({ kind: 'compaction', ts: c.ts, label: c.pre ? `compacted ${c.pre} → ${c.post}` : 'compacted' })),
    ...main.skills.map((k) => ({ kind: 'skill', ts: k.ts, label: k.name })),
    ...main.calls.filter((c) => c.name === 'Agent' || c.name === 'Task').map((c) => ({ kind: 'agent', ts: c.ts, label: c.target })),
  ].sort((a, b) => ms(a.ts) - ms(b.ts));
  const all = [...main.messages, ...t.agents.flatMap((a) => a.scan.messages)];
  return {
    totals: { new: all.reduce((n, m) => n + fresh(m), 0), reread: all.reduce((n, m) => n + m.cr, 0), out: all.reduce((n, m) => n + m.out, 0), messages: main.messages.length, calls: main.calls.length },
    window, peak: Math.max(0, ...main.messages.map((m) => m.ctx)),
    curve: curveOf(main.messages), marks,
    by_cause: [...cause].map(([k, tokens]) => ({ cause: k, tokens })).sort((a, b) => b.tokens - a.tokens),
    top_results: main.calls.filter((c) => c.chars).sort((a, b) => b.chars - a.chars).slice(0, AUDIT.topResults)
      .map((c) => ({ tool: c.name, target: c.target, chars: c.chars, tokens_est: Math.round(c.chars / AUDIT.charsPerToken), ts: c.ts })),
    rewrites, agents,
  };
}

/**
 * New tokens and re-reads per playbook phase for a task: every message of the given scans (sessions and their
 * subagents) goes to the phase running at its time (the last one started); before the first phase is `_before`,
 * after the run closed `_after`. `phases`: [{ key, title, start, end }] from the run's timeline.
 */
export function phaseTokens(scans, phases, { closedAt = null } = {}) {
  const list = phases.filter((p) => p.start).map((p) => ({ ...p, from: ms(p.start) })).sort((a, b) => a.from - b.from);
  const rows = new Map([['_before', { key: '_before', title: 'Before the run', new: 0, reread: 0, messages: 0 }], ...list.map((p) => [p.key, { key: p.key, title: p.title ?? p.key, new: 0, reread: 0, messages: 0 }]), ['_after', { key: '_after', title: 'After the run closed', new: 0, reread: 0, messages: 0 }]]);
  const end = closedAt ? ms(closedAt) : Infinity;
  for (const s of scans) {
    for (const m of [...s.main.messages, ...s.agents.flatMap((a) => a.scan.messages)]) {
      const t = ms(m.ts);
      if (!Number.isFinite(t)) continue;
      const p = t > end ? null : [...list].reverse().find((x) => x.from <= t);
      const row = rows.get(t > end ? '_after' : p ? p.key : '_before');
      row.new += fresh(m); row.reread += m.cr; row.messages++;
    }
  }
  return [...rows.values()].filter((r) => r.messages || !r.key.startsWith('_'));
}

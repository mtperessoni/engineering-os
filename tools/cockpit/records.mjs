// A session record for the page (digest fields, live state, totals), what ran in it, whether it worked on its subject,
// and the links that bring a live VS Code session forward.
import path from 'node:path';
import { CITED_MIN } from '../run-log/log.mjs';
import { CONTEXT_WINDOW } from './limits.mjs';
import { arr, isoOf, num, numOrNull, objOf, str } from './sources/read.mjs';
import { subjectKind } from './sources/vault.mjs';

/** Whether a session worked on its subject or only mentioned it (the run log files each session under the key it cited
 *  most, even in passing). Worked: the key was confirmed (tracker call, checkout, branch), or the session's branch or
 *  title names it, or nothing says otherwise. Mentioned: it cited the key without fetching it, checking it out or
 *  naming it (however often: a conversation can quote a key all day). Only ticket subjects are judged. */
export function relationOf({ subject, keys = [], branches = [], title = null }) {
  if (subjectKind(subject) !== 'ticket') return { relation: 'worked', why: 'not a ticket' };
  const s = String(subject).toUpperCase();
  const mine = keys.find((k) => String(k?.key ?? '').toUpperCase() === s);
  if (!mine) return { relation: 'worked', why: 'no evidence either way' };
  if (mine.confirmed) return { relation: 'worked', why: `its tracker call or checkout confirmed ${subject}` };
  if (branches.some((b) => String(b).toUpperCase().includes(s))) return { relation: 'worked', why: `its branch names ${subject}` };
  if (title && String(title).toUpperCase().includes(s)) return { relation: 'worked', why: `its title names ${subject}` };
  const other = keys.find((k) => k?.confirmed && String(k.key).toUpperCase() !== s);
  if (other) return { relation: 'mentioned', why: `it confirmed ${other.key} and only mentioned ${subject}` };
  if ((Number(mine.weight) || 0) < CITED_MIN) return { relation: 'mentioned', why: `it mentioned ${subject} in passing` };
  return { relation: 'mentioned', why: `it cited ${subject} but never fetched it, checked it out or named it` };
}

/** What ran in a session, as counts a person reads: skills (ok and failed per name, first use first), subagents,
 *  checks green and red with the last result, commits, pushes, PRs, interruptions, denied permissions, compactions. */
export function ranOf(s) {
  const skills = new Map();
  for (const k of arr(s.skills)) {
    const name = str(k?.name ?? k);
    if (!name) continue;
    const row = skills.get(name) ?? { name, ok: 0, error: 0 };
    if (k?.result === 'error') row.error++; else row.ok++;
    skills.set(name, row);
  }
  const agents = { ok: 0, error: 0, other: 0 };
  for (const a of arr(s.agents)) { if (a?.result === 'ok' || a?.result === 'recovered') agents.ok++; else if (a?.result === 'error') agents.error++; else agents.other++; }
  const checks = arr(s.checks).filter((c) => c && c.exit != null);
  const lastCheck = checks.at(-1);
  return {
    skills: [...skills.values()],
    agents,
    checks: { green: checks.filter((c) => Number(c.exit) === 0).length, red: checks.filter((c) => Number(c.exit) !== 0).length, last: lastCheck ? (Number(lastCheck.exit) === 0 ? 'green' : 'red') : null },
    commits: arr(s.commits).length, pushes: num(s.pushes), prs: num(s.prs), interrupts: num(s.interrupts), denials: num(s.denials), compactions: num(s.compactions),
  };
}
export const newWork = (by) => (by ? by.in + by.out + by.cache_write : null);
export const windowOf = (models = []) => Math.max(...(models.length ? models : ['']).map((m) => CONTEXT_WINDOW.find(([re]) => re.test(String(m)))[1]));

/** One session record for the page: digest fields, live state, totals, and what ran in it (`ran`, which the page's
 *  journal reads; the check commands themselves stay out of the page snapshot). */
export function sessionRecord(d, extra) {
  const tokens = num(d.tokens);
  const agentsT = num(d.tokens_agents);
  // The digest splits the main session (tokens_by) and its agents (tokens_agents_by) apart; the page shows their sum,
  // like the transcript reading that stands in for older digests.
  const part = (o, k) => (o && typeof o === 'object' ? num(o[k]) : 0);
  const tb = d.tokens_by && typeof d.tokens_by === 'object'
    ? { ...Object.fromEntries(['in', 'out', 'cache_read', 'cache_write'].map((k) => [k, part(d.tokens_by, k) + part(d.tokens_agents_by, k)])), source: str(d.tokens_by.source) ?? 'digest' }
    : null;
  const rec = {
    id: String(d.session ?? extra.id),
    name: extra.name ?? null,
    live: Boolean(extra.live),
    status: extra.status ?? 'ended',
    status_since: extra.status_since ?? null,
    on_prompt: Boolean(extra.live && extra.on_prompt), // plan 023: the registry says it stopped on a prompt in its tab
    source: extra.source ?? d.source ?? null,
    file: extra.file ?? null,
    project: str(d.project) ?? str(extra.project) ?? '_unregistered',
    subject: str(d.subject) ?? str(extra.subject),
    subject_from: str(d.subject_from),
    repo: str(d.repo),
    cwd: str(d.cwd) ?? str(extra.cwd),
    branches: arr(d.branches).map(String),
    models: arr(d.models).map(String),
    started: isoOf(d.started) ?? extra.started ?? null,
    ended: extra.live ? null : isoOf(d.ended),
    last: isoOf(d.ended) ?? isoOf(d.started),
    active_min: num(d.active_min),
    tokens, tokens_agents: agentsT, tokens_total: tokens + agentsT,
    tokens_by: tb, tokens_new: newWork(tb),
    usage_by_day: arr(d.usage_by_day), // from the transcript while it is on disk; empty in a digest (model.mjs fills it)
    activity: extra.live && d.activity ? d.activity : null,
    // The harness's title, the run folders it touched; for an open session also what it asked and said last.
    title: str(d.title),
    run_refs: arr(d.run_refs).map(String),
    // The ticket keys the run log weighed for this session (refs.keys), and the tracker titles its transcript holds.
    keys: arr(d.refs?.keys).slice(0, 8).map((k) => ({ key: str(k?.key), confirmed: Boolean(k?.confirmed), weight: num(k?.weight) })),
    tracker: Object.fromEntries(Object.entries(objOf(d.tracker)).map(([k, v]) => [k, { title: str(v?.title), parent_key: str(v?.parent_key), parent_title: str(v?.parent_title), status: str(v?.status), category: str(v?.category), type: str(v?.type) }])),
    relation: 'worked', relation_why: null,
    asking: extra.live ? arr(d.asking).map(String) : [],
    // Its last message: live from the transcript, ended from the digest (plan 013 D8); redacted and cut by both.
    last_text: str(d.last_text),
    owner_last: extra.live ? isoOf(d.owner_last) : null,
    // Plan 029, live only: when it last handed back, a peer's turn after that, its open background jobs, the owner's stop.
    handback_at: extra.live ? isoOf(d.handback_at) : null,
    peer_reply: extra.live && d.peer_reply ? { from: str(d.peer_reply.from), ts: isoOf(d.peer_reply.ts) } : null,
    background: extra.live ? arr(d.background).map(objOf).map((j) => ({ tool: str(j.tool), desc: str(j.desc), since: isoOf(j.since) })) : [],
    interrupted: extra.live ? isoOf(d.interrupted) : null,
    closed: null, // set by the model from the subject's notes (closingOf, plan 018)
    conclusion: null, // set by the model: what its own note says it concluded (conclusionOf, plan 029)
    waits: false, // set by the model: it waits for the owner now (sessionWaits)
    ask: extra.live && d.ask && typeof d.ask === 'object' ? { kind: str(d.ask.kind), questions: arr(d.ask.questions).map(String), options: arr(d.ask.options).map(String), summary: str(d.ask.summary) } : null,
    peak_context: num(d.peak_context),
    context_window: windowOf(arr(d.models)),
    turns: num(d.turns), tool_calls: num(d.tool_calls), owner_turns: num(d.owner_turns),
    edits: num(d.edits), compactions: num(d.compactions), interrupts: num(d.interrupts), denials: num(d.denials),
    pushes: num(d.pushes), prs: num(d.prs),
    agents: arr(d.agents).map(objOf).map((a) => ({ type: str(a.type), desc: str(a.desc), result: str(a.result), model: str(a.model), by: str(a.by), started: isoOf(a.started ?? a.ts), ended: isoOf(a.ended), active_min: numOrNull(a.active_min), tokens: numOrNull(a.tokens), tool_calls: numOrNull(a.tool_calls), peak_context: numOrNull(a.peak_context) })),
    checks: arr(d.checks).map(objOf).map((c) => ({ kind: str(c.kind), cmd: str(c.cmd), ts: isoOf(c.ts), exit: numOrNull(c.exit), by: str(c.by) })),
    commits: arr(d.commits).map(objOf).map((c) => ({ sha: str(c.sha), branch: str(c.branch), ts: isoOf(c.ts), subject: str(c.subject) })),
    pr_titles: arr(d.pr_titles).map(String),
    areas: arr(d.areas).map(objOf).map((a) => ({ path: str(a.path), edits: num(a.edits) })).filter((a) => a.path),
    tool_errors: Object.fromEntries(Object.entries(objOf(d.tool_errors)).map(([k, v]) => [k, num(v)])),
    flags: arr(d.flags).map(String),
    skills: arr(d.skills).map((k) => ({ name: str(k?.name ?? k), result: str(k?.result), by: str(k?.by) })),
    eval: Boolean(d.eval),
    quota_hit: num(d.quota_hit ?? d.summary?.quota_hit), // usage-limit errors in the session (plan 052); older digests have none
    quota_hit_at: d.quota_hit_at ?? null, // the first one's time: the end of the window that hit (quota.mjs)
    runs: [],
    entrypoint: str(extra.entrypoint),
    open: null,
  };
  rec.ran = ranOf(rec);
  return rec;
}

/**
 * Links that bring a live VS Code session forward (CKP-SES-01): the window that holds its folder, then the session tab,
 * through the Claude Code extension's URI handler (`/open?session=`, which reveals an open tab and resumes otherwise).
 * None for an ended session (the cockpit never resumes one, PRD §10), a terminal session, or an id the extension rejects.
 */
export function openLinks(s) {
  const id = String(s?.id ?? '');
  if (!s?.live || s.entrypoint !== 'claude-vscode' || !id || /[\\/\0]|\.\./.test(id)) return null;
  const p = s.cwd ? String(s.cwd).replace(/\\/g, '/').split('/').map((seg, i) => (i === 0 && /^[A-Za-z]:$/.test(seg) ? seg : encodeURIComponent(seg))).join('/') : null;
  return {
    window: p ? `vscode://file${p.startsWith('/') ? '' : '/'}${p}` : null,
    session: `vscode://anthropic.claude-code/open?session=${encodeURIComponent(id)}`,
  };
}

// Orchestrator cockpit page (plan 010). Plain ES module, no dependencies. Every value from the snapshot is escaped
// before it reaches innerHTML; tooltips read data-* attributes and write them with textContent.
// Calm by default: technical detail (IDs, flags, commands, files, minor alerts, ad hoc work) shows on request only.
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// Lookup tables keyed by store values have no prototype, so a value like "constructor" finds nothing. Defined first:
// tables below are built when the module loads.
const table = (o) => Object.assign(Object.create(null), o);
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage blocked: per-viewer convenience only */ } },
};
const S = {
  snap: null, version: null, runs: new Map(), sessions: new Map(), pending: false, connected: false, loadedAt: 0,
  details: store.get('cockpit.details', '0') === '1', range: 14, sev: 'top', pickRun: null,
  group: store.get('cockpit.group', 'status'), project: 'all', q: '', adhoc: false, older: false,
  show: new Set(), page: {},
  ana: null, anaDays: 7, anaBy: 'group', anaSort: 'tokens', anaOutcome: 'all', anaOutliers: false, anaReasons: false,
};

// --- formatting and language ----------------------------------------------------------------------------------------

const ms = (t) => (typeof t === 'number' ? t : Date.parse(t ?? '') || NaN);
const minsSince = (t) => Math.round((Date.now() - ms(t)) / 60000);
const tok = (n) => { if (n == null) return '—'; n = Number(n) || 0; return n >= 1e9 ? `${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e8 ? 0 : 1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(n >= 1e5 ? 0 : 1)}k` : String(Math.round(n)); };
const dur = (m) => (m == null || !Number.isFinite(m) ? '—' : m < 1 ? 'under a minute' : m < 60 ? `${m} min` : m < 2880 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${Math.floor(m / 1440)} days`);
const ago = (t) => { const m = minsSince(t); return !Number.isFinite(m) ? '—' : m < 1 ? 'just now' : `${dur(m)} ago`; };
const secs = (t) => { const s = Math.round((Date.now() - ms(t)) / 1000); return !Number.isFinite(s) ? '' : s < 60 ? `${s} s` : dur(Math.round(s / 60)); };
const clock = (t) => { const d = new Date(ms(t)); return Number.isFinite(d.getTime()) ? d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'; };
const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
// A project by its real name (project.yaml `name`, read from the Vault at run time); its id is the short badge.
const projName = (id) => S.snap?.projects?.find((p) => p.id === id)?.name ?? (id === '_unregistered' ? 'No project' : id === '_ambiguous' ? 'Ambiguous project' : id);
const projBadge = (id) => (S.snap?.projects?.find((p) => p.id === id)?.name ? `<span class="badge" title="project id">${esc(id)}</span>` : '');
/** "fe · shop-client": a run's repository key with the name of its remote. */
const repoName = (project, key) => { const r = S.snap?.projects?.find((p) => p.id === project)?.repos?.find((x) => x.key === key); return r && r.name !== key ? `${key} · ${r.name}` : key; };
// A session is named by what it works on (the harness's own /resume title), then by its terminal name.
const sesName = (s) => s?.title || s?.name || (s?.id ? `session ${s.id.slice(0, 8)}` : '—');
const termName = (s) => (s?.name ? `terminal ${s.name}` : s?.id ? `session ${s.id.slice(0, 8)}` : '');
const cut = (t, n) => { t = String(t ?? ''); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
/** The run a session works on, as words: "Bug fix r1 · Diagnose" (confirmed links first). */
function sessionRun(s) {
  const l = [...(s.runs ?? [])].sort((a, b) => (a.link === 'confirmed' ? -1 : 1) - (b.link === 'confirmed' ? -1 : 1))[0];
  const r = l && S.snap.runs.find((x) => x.id === l.run);
  if (!r) return null;
  return { run: r, link: l.link, text: `${pbName(r.playbook) || 'run'} ${/-(r\d+)$/.exec(r.folder)?.[1] ?? ''}${currentLane(r) ? ` · ${currentLane(r).title}` : ''}` };
}
/** What an idle session wants from the owner: its open question, else the start of its last message. */
/** What a session expects from the owner, in one line: its question, the decision it wants, or that it finished. */
function sessionAsks(s, n = 200) {
  const a = s.ask;
  if (!a) return s.asking?.length ? `Asks you: ${cut(s.asking.join(' · '), n)}` : '';
  if (a.kind === 'question') return `Asks you: ${cut(a.questions.join(' · '), n)}`;
  if (a.kind === 'decision') return `Wants your decision${a.options.length ? ` on ${a.options.length} items` : ''}${a.questions.length ? `: ${cut(a.questions.at(-1), n)}` : ''}`;
  return `Finished, waiting for your next instruction${a.summary ? `: ${cut(a.summary, n)}` : ''}`;
}
/** The full "what it expects from you" block of a session: the questions, the numbered choices, or the report. */
function askBlock(s) {
  const a = s.ask;
  if (!a && !s.last_text) return '';
  const head = !a ? 'Its last message' : a.kind === 'question' ? '❓ It asks you' : a.kind === 'decision' ? '🗳 It wants your decision' : '✓ It finished and waits for your next instruction';
  const qs = (a?.questions ?? []).map((q) => `<div class="ask-q">${esc(q)}</div>`).join('');
  const opts = a?.options?.length ? `<ol class="ask-opts">${a.options.map((o) => `<li>${esc(o.replace(/^\d+[.)]\s*/, ''))}</li>`).join('')}</ol>` : '';
  const sum = a?.kind === 'report' && a.summary ? `<div class="say">${esc(a.summary)}</div>` : '';
  const full = s.last_text ? `${shown(`msg-${s.id}`) ? `<p class="say muted" style="white-space:pre-wrap;margin:10px 0 0">${esc(s.last_text)}</p>` : ''}<div style="margin-top:8px">${reveal(`msg-${s.id}`, 'the whole message')}</div>` : '';
  return `<div class="askbox ${a?.kind ?? ''}"><div class="ask-h">${esc(head)}</div>${qs}${opts}${sum}${full}<div class="muted" style="font-size:12px;margin-top:8px">Answer in ${esc(termName(s))}. Read from its transcript, credentials redacted.</div></div>`;
}
/** "What ran" in a session, as chips: skills, subagents, checks, commits, push, PR, interruptions. */
function ranChips(r) {
  if (!r) return '';
  const c = [];
  for (const k of r.skills) {
    if (k.ok) c.push(`<span class="rc ok" title="skill">✓ ${esc(k.name)}${k.ok > 1 ? ` ×${k.ok}` : ''}</span>`);
    if (k.error) c.push(`<span class="rc bad" title="skill failed">✕ ${esc(k.name)}${k.error > 1 ? ` ×${k.error}` : ''}</span>`);
  }
  if (r.agents.ok || r.agents.error || r.agents.other) c.push(`<span class="rc ${r.agents.error ? 'warn' : 'ok'}">${esc(plural(r.agents.ok + r.agents.error + r.agents.other, 'subagent'))}${r.agents.error ? `, ${r.agents.error} failed` : ''}</span>`);
  const n = r.checks.green + r.checks.red;
  if (n) c.push(`<span class="rc ${r.checks.last === 'red' ? 'bad' : 'ok'}" title="tests, lint, typecheck, build">${esc(plural(n, 'check'))}: ${r.checks.green} green, ${r.checks.red} red · last ${esc(r.checks.last ?? '?')}</span>`);
  if (r.commits) c.push(`<span class="rc ok">${esc(plural(r.commits, 'commit'))}</span>`);
  if (r.pushes) c.push(`<span class="rc ok">pushed${r.pushes > 1 ? ` ×${r.pushes}` : ''}</span>`);
  if (r.prs) c.push(`<span class="rc ok">${esc(plural(r.prs, 'PR'))} opened</span>`);
  if (r.interrupts) c.push(`<span class="rc warn">you interrupted it${r.interrupts > 1 ? ` ×${r.interrupts}` : ''}</span>`);
  if (r.denials) c.push(`<span class="rc warn">${esc(plural(r.denials, 'permission'))} denied</span>`);
  if (r.compactions) c.push(`<span class="rc">context compacted${r.compactions > 1 ? ` ×${r.compactions}` : ''}</span>`);
  return c.length ? `<div class="rchips">${c.join('')}</div>` : '<div class="muted" style="font-size:12.5px">nothing recorded: no skill, subagent, check or commit</div>';
}
// Skills as what they achieved, for the ticket's story. A skill not listed here stays in the technical details.
const SKILL_VERB = table({
  'new-ticket-worktree': 'workspace prepared', 'write-tests': 'tests written', 'create-pr': 'PR opened', 'review-pr': 'PR reviewed',
  'acceptance-criteria-verify': 'acceptance criteria checked', 'bug-resolution': 'bug investigated with the playbook',
  'feature-development': 'feature built with the playbook', 'pr-feedback': 'PR feedback handled', 'pr-review': 'PR reviewed with the playbook',
  'doc-audit': 'docs audited', 'ticket-tester': 'ticket tested',
});
const capital = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
/** What a session did, in one or two plain sentences: what it delivered, then how the tests ended. */
function storyOf(x) {
  const r = x.ran;
  if (!r) return '';
  const done = [...new Set(r.skills.filter((k) => k.ok && SKILL_VERB[k.name]).map((k) => SKILL_VERB[k.name]))];
  if (r.prs && !done.includes('PR opened')) done.push('PR opened');
  if (r.commits) done.push(`${plural(r.commits, 'commit')}${r.pushes ? ' pushed' : ' (not pushed)'}`);
  const failed = r.skills.filter((k) => k.error && SKILL_VERB[k.name]).map((k) => SKILL_VERB[k.name]);
  const n = r.checks.green + r.checks.red;
  const tests = n ? `Tests ${r.checks.last === 'red' ? 'failing' : 'passing'} at the end${r.checks.red ? ` (${r.checks.green} of ${n} runs green)` : ''}.` : '';
  const parts = [];
  if (done.length) parts.push(`${capital(done.join(', '))}.`);
  if (failed.length) parts.push(`Failed: ${failed.join(', ')}.`);
  if (r.agents.error) parts.push(`${capital(plural(r.agents.error, 'subagent'))} failed.`);
  if (tests) parts.push(tests);
  if (!parts.length) return x.live ? '' : 'Short session: no tests, commits or PR recorded.';
  return parts.join(' ');
}
/** The ticket's status in one sentence, from the sessions that worked on it and its run: what to do next. */
function statusCard(row, run, sessions) {
  const busy = sessions.find((x) => x.status === 'busy');
  const idle = sessions.filter((x) => sessionState(x) === 'idle');
  let cls = 'quiet', head, body = '', action = '';
  if (run?.waiting) {
    cls = 'wait';
    head = `⏸ Waiting for your answer: ${run.waiting.sheet_title ?? `gate ${run.waiting.gate ?? run.next}`}`;
    body = `${run.waiting.items?.length ? `${plural(run.waiting.items.length, 'decision')} to make, ` : ''}waiting for ${dur(minsSince(run.waiting.since ?? run.updated))}. The choices are listed below.`;
    if (run.waiting.sheet_file) action = `<button class="btn primary" data-file="${esc(run.waiting.sheet_file)}" data-runid="${esc(run.id)}">Open the sheet</button>`;
  } else if (busy) {
    cls = 'busy';
    head = `● Working now: ${sesName(busy)}`;
    body = sessionSays(busy).replace(/^Working: /, 'It is ');
    action = openBtn(busy);
  } else if (idle.length) {
    const x = idle[0];
    cls = 'wait';
    head = `⏸ ${sesName(x)} waits for your reply`;
    body = sessionAsks(x, 260) || `Idle for ${dur(minsSince(x.status_since))}.`;
    action = `${openBtn(x)} ${link(href.session(x.id), 'See the message')}`;
  } else {
    // Nothing runs or waits: say how it ended, and how sure that is (plan 013 D2).
    const note = row.notes.at(-1);
    const o = row.outcome;
    const [, icon, label] = TASK_OUTCOME[o?.value] ?? ['', '•', 'Nobody is working on it now'];
    cls = o?.closed ? (o.success ? 'done' : 'quiet') : 'quiet';
    head = o?.reopened ? `▶ Reopened: a session worked on it after it was marked ${TASK_OUTCOME[o.previous?.value]?.[2]?.toLowerCase() ?? 'closed'}` : `${icon} ${label}${o?.closed ? ' · nothing waits for you' : ''}`;
    const why = !o ? '' : o.confidence === 'confirmed' ? `Confirmed by ${OUTCOME_FROM[o.from] ?? o.from}${o.status ? ` (${o.status})` : ''}.` : o.value === 'delivered' ? 'Probable: its sessions committed or opened a PR, but no closing note or run says it is finished.' : o.value === 'no_result' ? 'No commit, PR or closing note was recorded: it may be stalled or abandoned.' : '';
    body = `${why} Last activity ${ago(row.last)}.${note?.left ? ` Left: ${note.left}.` : ''}`;
  }
  return `<section class="statusbox ${cls}"><div class="sb-main"><div class="sb-h">${esc(head)}</div><div class="sb-b">${esc(body)}</div></div>${action ? `<div class="sb-a">${action}</div>` : ''}</section>`;
}
// --- task progress (plan 013: tools/cockpit/progress.mjs computes it; the page only draws it) ---------------------------

// Each stage: its icon and colour class (the series palette; red for a regression).
const MS_LOOK = table({
  started: ['▶', 's1'], understood: ['✎', 's1'], reproduced: ['◎', 's2'], diagnosed: ['⌕', 's2'], planned: ['☰', 's4'], approved: ['✔', 's4'],
  implemented: ['⚙', 's1'], verified: ['✓', 's3'], reviewed: ['◈', 's5'], shipped: ['⇪', 's6'], closed: ['★', 's3'], regressed: ['↺', 'bad'],
});
const TASK_OUTCOME = table({
  done: ['ok', '✓', 'Done'], delivered: ['ok', '⇪', 'Delivered'], partial: ['partial', '◐', 'Partly done'], failed: ['bad', '✕', 'Failed'],
  abandoned: ['', '✕', 'Abandoned'], open: ['busy', '▶', 'In progress'], no_result: ['', '…', 'No result recorded'],
});
const OUTCOME_FROM = table({ run: 'its playbook run', note: 'its closing note', tracker: 'the tracker', sessions: 'what its sessions did' });
const STORY_FROM = table({ note: 'written by the session', commit: 'its first commit', milestones: 'what it did', title: 'the session title', facts: 'its facts' });
/** The outcome as a pill: solid when a run, a note or the tracker confirms it, dashed when only its sessions suggest it. */
function outcomeBadge(o) {
  if (!o) return '';
  const [c, i, l] = TASK_OUTCOME[o.value] ?? ['', '•', o.value];
  return `<span class="pill oc ${c}${o.confidence === 'probable' ? ' prob' : ''}" ${tipAttr([`${l} (${o.confidence})`, `from ${OUTCOME_FROM[o.from] ?? o.from}`])}><span class="i" aria-hidden="true">${i}</span>${esc(l)}${o.confidence === 'probable' ? ' ?' : ''}</span>`;
}
/** One stage reached, as a coloured chip: dashed when inferred from a session, solid when a run recorded it. */
function msChip(m) {
  const [i, c] = MS_LOOK[m.key] ?? ['•', ''];
  return `<span class="mchip ${c}${m.source === 'inferred' ? ' inf' : ''}" ${tipAttr([m.text ?? m.label, `${m.source === 'recorded' ? 'recorded by the run' : 'inferred from the session'} · ${clock(m.ts)}`])}><span class="i" aria-hidden="true">${i}</span>${esc(m.label)}${m.count > 1 ? ` ×${m.count}` : ''}</span>`;
}
/** The task's stages as a stepper (big) or a row of dots (mini): reached, the furthest one, a regression in red. */
function progressBar(row, { mini = false } = {}) {
  const m = row.milestones;
  if (!m?.stepper?.length) return '';
  const steps = m.stepper;
  if (mini) {
    return `<div class="mprog" role="img" aria-label="${esc(`Stages: ${steps.filter((x) => x.reached).map((x) => x.label).join(', ') || 'none yet'}`)}">${steps.map((x) => { const [, c] = MS_LOOK[x.key] ?? ['', '']; const now = x.key === m.current; return `<span class="d ${x.reached ? c : ''}${now ? ' now' : ''}${now && m.regressed ? ' bad' : ''}" title="${esc(x.label)}${x.ts ? ` · ${esc(clock(x.ts))}` : ''}"></span>`; }).join('')}<span class="l">${esc(m.regressed ? 'Regressed after retest' : (steps.find((x) => x.key === m.current)?.label ?? 'Not started'))}</span></div>`;
  }
  return `<div class="stepper mstepper" role="list">${steps.map((x) => {
    const [i, c] = MS_LOOK[x.key] ?? ['•', ''];
    const now = x.key === m.current;
    const cls = x.reached ? (now ? `now ${c}${m.regressed ? ' block' : ''}` : `done ${c}`) : '';
    return `<div class="step ${cls}" role="listitem"><div class="c" aria-hidden="true">${x.reached ? i : ''}</div><div class="l">${esc(x.label)}</div><div class="g">${x.ts ? esc(clock(x.ts)) : !x.reached && x.key === 'closed' ? 'not yet' : ''}</div></div>`;
  }).join('')}</div>${m.regressed ? '<p class="muted" style="margin:8px 0 0;font-size:12.5px">↺ The last check after the change failed: it was retested and went red again.</p>' : ''}`;
}
/** A task's rows: the ticket and the branch subjects that name it (plan 013 D1); its sessions, runs and totals over all. */
const taskRows = (row) => [row, ...(row.aliases ?? []).map((a) => S.snap.subjects.find((x) => x.project === row.project && x.subject === a)).filter(Boolean)];
const taskSessions = (row) => { const keys = new Set(taskRows(row).map((r) => r.subject)); return S.snap.sessions.filter((x) => x.project === row.project && keys.has(x.subject) && x.relation !== 'mentioned'); };
const taskRuns = (row) => taskRows(row).flatMap(runsOf);
const taskTotals = (row) => taskRows(row).reduce((t, r) => ({ live: t.live + r.live, sessions: t.sessions + r.sessions.length, commits: t.commits + r.commits, alerts: t.alerts + r.alerts, active: t.active + r.active_min, tokens: t.tokens + (r.tokens_split ? r.tokens_new : r.tokens), split: t.split && r.tokens_split }), { live: 0, sessions: 0, commits: 0, alerts: 0, active: 0, tokens: 0, split: true });
/** The newest session's headline, for a card. */
const lastHeadline = (row) => taskSessions(row).sort((a, b) => ms(b.started) - ms(a.started))[0]?.story?.headline ?? null;

/** What happened, newest first: one entry per session (its headline, what it did, the stages it reached, its last word)
 *  and per playbook run (the stages its ledger recorded), and the outcome when nothing else closed it. */
function progressTimeline(row) {
  const events = row.milestones?.events ?? [];
  const entries = [
    ...taskSessions(row).map((x) => ({ ts: x.started, x, ms: events.filter((e) => e.session === x.id) })),
    ...taskRuns(row).map((r) => ({ ts: r.started ?? r.updated, r, ms: events.filter((e) => e.run === r.id) })).filter((e) => e.ms.length),
  ];
  const tail = events.filter((e) => !e.session && !e.run);
  if (tail.length) entries.push({ ts: tail.at(-1).ts ?? row.last, outcome: tail.at(-1) });
  if (!entries.length) return empty('No session has worked on it yet.');
  entries.sort((a, b) => ms(b.ts) - ms(a.ts));
  const { items, pager } = pageOf('timeline', entries);
  const when = (t) => new Date(ms(t)).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const dotOf = (list) => { const top = list.filter((m) => MS_LOOK[m.key]).sort((a, b) => MILESTONE_ORDER.indexOf(b.key) - MILESTONE_ORDER.indexOf(a.key))[0]; return top ? (top.key === 'regressed' || list.at(-1)?.key === 'regressed' ? 'bad' : MS_LOOK[top.key][1]) : ''; };
  const html = items.map((e) => {
    if (e.outcome) return `<li class="tl-item"><span class="tl-dot ${MS_LOOK.closed[1]}" aria-hidden="true">★</span><div class="tl-head"><span class="tl-when">${esc(when(e.ts))}</span></div><div class="tl-h">${esc(e.outcome.text ?? 'Closed')}</div></li>`;
    if (e.r) return `<li class="tl-item"><span class="tl-dot ${dotOf(e.ms)}" aria-hidden="true">▣</span><div class="tl-head"><span class="tl-when">${esc(when(e.ts))}</span><span class="tag">playbook run</span></div><div class="tl-h">${link(href.run(e.r.id), `${pbName(e.r.playbook)} run`)} ${pill(e.r.status)}</div>${e.r.progress ? `<div class="tl-b">${esc(e.r.progress)}</div>` : ''}<div class="tl-ms">${e.ms.map(msChip).join('')}</div></li>`;
    const x = e.x;
    const st = sessionState(x);
    const mark = x.live ? (st === 'busy' ? '<span class="pill busy">working now</span>' : '<span class="pill wait">waiting for you</span>') : x.ran?.checks.last === 'red' ? '<span class="pill bad">ended red</span>' : '';
    const story = x.story ?? { headline: sesName(x), body: null, from: 'title' };
    const said = !x.live && x.last_text ? `<blockquote class="tl-q"><span class="tl-ql">Its last message</span>${esc(cut(x.last_text, 260))}</blockquote>` : x.live && st === 'idle' && sessionAsks(x) ? `<blockquote class="tl-q"><span class="tl-ql">It asks you</span>${esc(sessionAsks(x, 260))}</blockquote>` : '';
    return `<li class="tl-item${x.live ? ' live' : ''}"><span class="tl-dot ${dotOf(e.ms)}" aria-hidden="true">${x.live ? '●' : ''}</span>
      <div class="tl-head"><span class="tl-when">${esc(when(x.started))}</span><span>${esc(dur(x.active_min))}</span>${link(href.session(x.id), sesName(x))}${mark}${x.subject !== row.subject ? `<span class="tag">${esc(x.subject)}</span>` : ''}</div>
      <div class="tl-h">${esc(story.headline)}<span class="tl-src">${esc(STORY_FROM[story.from] ?? '')}</span></div>
      ${story.body ? `<div class="tl-b">${esc(story.body)}</div>` : ''}
      ${e.ms.length ? `<div class="tl-ms">${e.ms.map(msChip).join('')}</div>` : ''}
      ${said}</li>`;
  }).join('');
  return `<ol class="tl">${html}</ol>${pager}`;
}
const MILESTONE_ORDER = ['started', 'understood', 'reproduced', 'diagnosed', 'planned', 'approved', 'implemented', 'verified', 'reviewed', 'shipped', 'closed', 'regressed'];

/** One page of a list, and its pager ("11–20 of 40 ‹ ›"); the page is kept per list across live updates. */
function pageOf(key, list, size = 10) {
  const pages = Math.max(1, Math.ceil(list.length / size));
  const n = Math.max(0, Math.min(S.page[key] ?? 0, pages - 1));
  const items = list.slice(n * size, n * size + size);
  const pager = list.length > size ? `<div class="pager"><span>${n * size + 1}–${Math.min(list.length, (n + 1) * size)} of ${list.length}</span><button class="chip" data-page="${esc(key)}|${n - 1}" ${n ? '' : 'disabled'} aria-label="previous page">‹</button><button class="chip" data-page="${esc(key)}|${n + 1}" ${n + 1 < pages ? '' : 'disabled'} aria-label="next page">›</button></div>` : '';
  return { items, pager };
}
const KIND = table({ ticket: ['Ticket', '◆'], plan: ['Core plan', '▣'], pr: ['Pull request', '⇄'], branch: ['Branch work', '⑂'], adhoc: ['Ad hoc', '◌'] });
const KIND_HELP = table({
  ticket: 'Work on a tracker ticket (its key named the session).',
  plan: 'Work on an engineering-os change plan, changes/NNN-… in Core (this cockpit is plan 010).',
  pr: 'Work on a pull request (review or feedback).',
  branch: 'Work on a git branch with no ticket or plan named.',
  adhoc: 'Sessions with no ticket, plan, PR or branch, grouped per day.',
});
const kindChip = (k) => { const [l, i] = KIND[k] ?? KIND.ticket; return `<span class="kind" title="${esc(KIND_HELP[k] ?? '')}"><i aria-hidden="true">${i}</i>${esc(l)}</span>`; };
const PLAYBOOK = table({ 'bug-resolution': 'Bug fix', 'feature-development': 'Feature', 'pr-feedback': 'PR feedback', 'pr-review': 'PR review', 'doc-audit': 'Doc audit', 'ticket-tester': 'Ticket test' });
const pbName = (p) => PLAYBOOK[p] ?? p ?? '';
const TOOL = table({ Bash: 'running a command', PowerShell: 'running a command', Read: 'reading a file', Edit: 'editing a file', Write: 'writing a file', Grep: 'searching the code', Glob: 'looking for files', Agent: 'waiting on a subagent', Task: 'waiting on a subagent', WebFetch: 'reading a web page', WebSearch: 'searching the web', Skill: 'loading a skill', Workflow: 'running a workflow' });
const toolText = (t) => { t = String(t ?? ''); return TOOL[t] ?? (t.startsWith('mcp__') ? `calling ${t.split('__')[1]}` : `using ${t}`); };
const href = { home: '#/', work: '#/work', tokens: '#/tokens', alerts: '#/alerts', project: (p) => `#/p/${encodeURIComponent(p)}`, ticket: (p, s) => `#/t/${encodeURIComponent(p)}/${encodeURIComponent(s)}`, run: (id) => `#/r/${encodeURIComponent(id)}`, session: (id) => `#/s/${encodeURIComponent(id)}` };
const link = (h, text, cls = '') => `<a href="${esc(h)}" class="${cls}">${esc(text)}</a>`;
const subjectTitle = (row) => {
  const adhoc = /^adhoc-.*?(\d{4}-\d{2}-\d{2})$/.exec(row?.subject ?? '');
  return row?.title ?? (adhoc ? `Ad hoc work, ${adhoc[1]}` : row?.subject ?? 'unfiled work');
};
const card = (title, body, { hint = '', right = '', flush = false, cls = '' } = {}) => `<section class="card ${cls}"><div class="card-head"><h2>${esc(title)}</h2>${hint ? `<span class="hint">${esc(hint)}</span>` : ''}${right ? `<div class="right">${right}</div>` : ''}</div><div class="card-body${flush ? ' flush' : ''}">${body}</div></section>`;
const kpi = (label, value, foot = '') => `<div class="card kpi"><div class="label">${esc(label)}</div><div class="value">${esc(value)}</div>${foot ? `<div class="foot">${esc(foot)}</div>` : ''}</div>`;
const empty = (t) => `<div class="empty">${esc(t)}</div>`;
const tipAttr = (lines) => `data-tip="${esc(lines.filter(Boolean).join('\n'))}" tabindex="0"`;
const tech = (html) => `<span class="tech">${html}</span>`;
/** A "show more" switch kept across live re-renders. */
const shown = (key) => S.show.has(key);
const reveal = (key, label) => `<button class="reveal" data-show="${esc(key)}" aria-expanded="${shown(key)}">${shown(key) ? '▴ Hide' : '▾ Show'} ${esc(label)}</button>`;
/**
 * "Open in VS Code" for a live VS Code session (CKP-SES-01): the model's links (`open`) bring forward the window that
 * holds the session's folder, then the session's tab. Navigation only: the cockpit never starts, steers or messages
 * a session (PRD §10). A plain button, never inside a link, so the row link and the button stay separate controls.
 */
const folderName = (cwd) => String(cwd ?? '').split(/[\\/]/).filter(Boolean).at(-1) ?? '';
const openBtn = (x) => (x?.open?.session ? `<button class="chip open-vsc" data-open-session="${esc(x.open.session)}" data-open-window="${esc(x.open.window ?? '')}" title="${esc(`Brings ${sesName(x)} forward in the VS Code window of ${folderName(x.cwd) || 'its folder'}`)}">↗ Open in VS Code</button>` : '');
function openInVsCode(t) {
  const vs = (u) => (/^vscode:\/\//.test(u ?? '') ? u : ''); // navigate to VS Code links only, whatever the page holds
  const openSession = vs(t.dataset.openSession), openWindow = vs(t.dataset.openWindow);
  if (!openSession) return;
  // First click: the folder's window, then the tab. A later click sends the tab link alone, in case the browser held it.
  if (openWindow && !t.dataset.opened) { location.href = openWindow; setTimeout(() => { location.href = openSession; }, 900); } else location.href = openSession;
  t.dataset.opened = '1';
  t.textContent = '↻ Open the tab again';
}

const STATUS = table({
  busy: ['busy', '●', 'working'], idle: ['wait', '⏸', 'waiting for your reply'], dormant: ['', '☾', 'asleep'], ended: ['', '■', 'finished'],
  active: ['busy', '▶', 'in progress'], 'waiting-human': ['wait', '⏸', 'waiting for your answer'], 'waiting-review': ['wait', '⏸', 'waiting for a review'],
  blocked: ['bad', '⛔', 'blocked'], done: ['ok', '✓', 'done'], partial: ['partial', '◐', 'partly done'], abandoned: ['', '✕', 'abandoned'], legacy: ['', '▤', 'old-format run'],
  ok: ['ok', '✓', 'ok'], fail: ['bad', '✕', 'failed'], error: ['bad', '✕', 'error'], unfinished: ['partial', '◐', 'unfinished'], launched: ['busy', '●', 'running'], recovered: ['ok', '↻', 'recovered'], stopped: ['', '■', 'stopped'], unknown: ['', '?', 'unknown'],
  confirmed: ['ok', '✓', 'confirmed'], probable: ['partial', '≈', 'probable'], unverified: ['', '?', 'unverified'], refuted: ['bad', '✕', 'refuted'],
  pass: ['ok', '✓', 'passed'], waiting: ['wait', '⏸', 'waiting'],
});
const pill = (st, label) => { const [c, i, l] = STATUS[st] ?? ['', '•', st ?? '—']; return `<span class="pill ${c}"><span class="i" aria-hidden="true">${i}</span>${esc(label ?? l)}</span>`; };
const SEV = table({ critical: 'C', high: 'H', medium: 'M', low: 'L' });
const sevBadge = (s) => `<span class="sev ${esc(s)}" title="${esc(s)}" aria-label="${esc(s)}">${esc(SEV[s] ?? '?')}</span>`;
const sessionState = (s) => (s.live ? (s.status === 'idle' && minsSince(s.status_since) > (S.snap?.limits?.dormantHours ?? 12) * 60 ? 'dormant' : s.status) : 'ended');

/** One sentence for what a session is doing. */
function sessionSays(s) {
  const st = sessionState(s);
  if (st === 'busy') return s.activity?.now ? `Working: ${toolText(s.activity.now.tool)} for ${secs(s.activity.now.since)}` : 'Working: thinking';
  if (st === 'idle') return `Finished its turn ${ago(s.status_since)}, waiting for your reply`;
  if (st === 'dormant') return `Asleep, idle for ${dur(minsSince(s.status_since))}`;
  return `Finished ${ago(s.ended ?? s.last)}`;
}
/** One sentence for where a run stands. */
function runSays(r) {
  if (!r) return '';
  const phase = currentLane(r)?.title;
  if (r.legacy) return 'An old-format run (no ledger), shown as files only';
  if (r.waiting) return `Waiting for your answer${r.waiting.sheet ? ` on ${r.waiting.sheet}` : ''} at ${r.waiting.gate ?? r.next} for ${dur(minsSince(r.waiting.since ?? r.updated))}`;
  if (r.status === 'active') return `In progress${phase ? `: ${phase}` : ''}${r.next ? `, next step ${r.next}` : ''}`;
  if (r.status === 'blocked') return r.next ? `Blocked at ${r.next}` : 'Blocked';
  if (r.status === 'done') return `Done ${ago(r.updated)}`;
  if (r.status === 'partial') return `Ended partly done ${ago(r.updated)}`;
  return `${STATUS[r.status]?.[2] ?? r.status} ${ago(r.updated)}`;
}
function currentLane(r) {
  if (!r || r.legacy || !r.timeline?.lanes?.length) return null;
  const key = r.timeline.marks.at(-1)?.lane;
  return r.timeline.lanes.find((l) => l.key === key) ?? r.timeline.lanes[0];
}

// --- data -----------------------------------------------------------------------------------------------------------

async function load() {
  try {
    const r = await fetch('/api/snapshot', { cache: 'no-store' });
    const s = await r.json();
    if (!r.ok) { setLive(false, 'no snapshot'); $('#main').innerHTML = `<div class="notice">The server could not read the stores yet: ${esc(s.error ?? r.status)}</div>`; return; }
    if (s.version !== S.version) { S.runs.clear(); S.sessions.clear(); }
    S.snap = s; S.version = s.version; S.loadedAt = Date.now();
    const ae = document.activeElement;
    if ((ae && $('#main').contains(ae) && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)) || !$('#drawer').hidden) { S.pending = true; return; }
    render();
  } catch { setLive(false, 'snapshot failed'); }
}
async function detail(kind, id) {
  const m = kind === 'run' ? S.runs : S.sessions;
  if (m.has(id)) return m.get(id);
  const r = await fetch(`/api/${kind}?id=${encodeURIComponent(id)}`, { cache: 'no-store' });
  const v = r.ok ? await r.json() : null;
  m.set(id, v);
  return v;
}
function connect() {
  const es = new EventSource('/api/events');
  es.addEventListener('version', (e) => { setLive(true); if (e.data && e.data !== S.version) load(); });
  es.onopen = () => setLive(true);
  es.onerror = () => setLive(false, 'reconnecting');
}
function setLive(on, text) {
  S.connected = on;
  $('#live').className = `live ${on ? 'on' : 'off'}`;
  $('#live-text').textContent = text ?? (on ? `live · ${Math.max(0, Math.round((Date.now() - S.loadedAt) / 1000))} s` : 'offline');
}
setInterval(() => { if (S.connected) setLive(true); }, 1000);

// --- derived views of the snapshot -------------------------------------------------------------------------------

// The sessions that worked on a subject; those that only mentioned it are row.mentioned, apart.
const sessionsOf = (row) => S.snap.sessions.filter((x) => x.project === row.project && x.subject === row.subject && x.relation !== 'mentioned');
const runsOf = (row) => row.runs.map((id) => S.snap.runs.find((r) => r.id === id)).filter(Boolean);
/** Board column of a subject (plan 013 D4, from the model's task state): working, needs, stalled (quiet, no result
 *  yet), finished, older (history: quiet for horizonDays). A snapshot without a state falls back to activity. */
const COLUMN_LANE = table({ running: 'working', waiting: 'needs', stalled: 'stalled', finished: 'finished', history: 'older' });
function laneOfRow(row) {
  if (row.state?.column) return COLUMN_LANE[row.state.column] ?? 'stalled';
  const ss = sessionsOf(row);
  if (ss.some((x) => x.status === 'busy')) return 'working';
  const run = runsOf(row).at(-1);
  if (run?.waiting || ss.some((x) => sessionState(x) === 'idle')) return 'needs';
  return minsSince(row.last) < 14 * 1440 ? 'stalled' : 'older';
}
function rowSays(row) {
  const ss = taskSessions(row); // the ticket's and its branch aliases' (plan 013 D1)
  const busy = ss.find((x) => x.status === 'busy');
  if (busy) return `${sesName(busy)}: ${sessionSays(busy).replace(/^Working: /, '')}`;
  const run = taskRuns(row).at(-1);
  if (run && !run.legacy && !['done', 'partial', 'abandoned'].includes(run.status)) return `${pbName(run.playbook)} · ${runSays(run)}`;
  const idle = ss.find((x) => sessionState(x) === 'idle');
  if (idle) return `${sesName(idle)} waits for your reply (${dur(minsSince(idle.status_since))})`;
  const headline = lastHeadline(row);
  if (headline) return `Last: ${headline}`;
  const note = row.notes.at(-1);
  if (note) return `Last outcome: ${STATUS[note.result]?.[2] ?? note.result}${note.left ? `; left: ${note.left}` : ''}`;
  if (run) return `${pbName(run.playbook)} · ${runSays(run)}`;
  return `Last activity ${ago(row.last)}`;
}
// A branch or PR subject that names a ticket is shown inside that ticket, not as a card of its own (plan 013 D1).
const visibleRows = () => S.snap.subjects.filter((r) => !r.alias_of && (S.adhoc || S.details || r.kind !== 'adhoc'));

// --- small visuals -------------------------------------------------------------------------------------------------

function ring(value, max, size = 64) {
  const p = Math.max(0, Math.min(1, max ? value / max : 0));
  const r = size / 2 - 6, c = 2 * Math.PI * r;
  const col = p >= 0.95 ? 'var(--critical)' : p >= 0.8 ? 'var(--warning)' : 'var(--s1)';
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" ${tipAttr([`${tok(value)} of ${tok(max)} tokens of context`, 'the largest single turn so far'])}><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--surface-3)" stroke-width="6"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/><text x="50%" y="48%" text-anchor="middle" font-size="13" font-weight="650" fill="var(--ink)">${Math.round(p * 100)}%</text><text x="50%" y="66%" text-anchor="middle" font-size="9" fill="var(--muted)">context</text></svg>`;
}
function spark(buckets) {
  if (!buckets) return '';
  const max = Math.max(...buckets, 1), W = 132, H = 30, bw = W / buckets.length;
  const now = Date.now();
  const bars = buckets.map((v, i) => { const h = v ? Math.max(2, (H - 2) * (v / max)) : 0; const end = new Date(now - (11 - i) * 300000); return `<rect x="${(i * bw + 1).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${h.toFixed(1)}" rx="1.5" fill="var(--s1)" ${tipAttr([`${tok(v)} new tokens`, `5 minutes to ${end.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`])}/>`; }).join('');
  return `<div class="spark"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="New tokens per 5 minutes, last hour"><line x1="0" x2="${W}" y1="${H - 0.5}" y2="${H - 0.5}" stroke="var(--axis)"/>${bars}</svg><span>new work · last hour</span></div>`;
}
/** The four kinds of tokens the API reports, with what each means for the owner. */
const TOKEN_KINDS = [
  ['out', 'output', 'var(--s2)', 'What the model wrote: answers, code, tool calls. The work produced.'],
  ['cache_write', 'context written to cache', 'var(--s3)', 'New content that entered the conversation (files read, command output, your messages), stored in the cache once. Billed once, at a premium.'],
  ['in', 'new input', 'var(--s1)', 'Input sent without the cache, usually only the newest part of a turn. Near zero is normal.'],
  ['cache_read', 'context re-read from cache', 'var(--axis)', 'The whole conversation, re-sent on every turn and served from the cache. Real and cheap, but not new work: why totals look huge.'],
];
function splitBar(by) {
  if (!by) return '<div class="say muted">The split of these tokens is not recorded for this session: its digest predates the split and its transcript is gone.</div>';
  const total = TOKEN_KINDS.reduce((n, [k]) => n + (by[k] || 0), 0) || 1;
  return `<div class="split" role="img" aria-label="Token split">${TOKEN_KINDS.map(([k, l, c]) => (by[k] ? `<span style="width:${(100 * by[k]) / total}%;background:${c}" ${tipAttr([`${tok(by[k])} ${l}`, `${pct(by[k], total)} % of all`])}></span>` : '')).join('')}</div>
    <div class="tokgrid">${TOKEN_KINDS.map(([k, l, c, help]) => `<div><div class="tk-h"><i style="background:${c}"></i>${esc(l)} <b>${esc(tok(by[k]))}</b> <span class="muted">${pct(by[k], total)} %</span></div><div class="tk-d">${esc(help)}</div></div>`).join('')}</div>`;
}
function stepper(run) {
  if (!run || run.legacy || !run.timeline?.lanes?.length) return '';
  const lanes = run.timeline.lanes;
  const cur = currentLane(run);
  const idx = Math.max(0, lanes.indexOf(cur));
  const closed = ['done', 'partial', 'abandoned'].includes(run.status);
  const state = run.waiting ? 'wait' : run.status === 'blocked' ? 'block' : '';
  const gates = (key) => run.timeline.marks.filter((m) => m.kind === 'gate' && m.lane === key).map((m) => `${m.label} ${m.result === 'pass' ? '✓' : m.result === 'fail' ? '✕' : '⏸'}`).join(' · ');
  return `<div class="stepper" role="list">${lanes.map((l, i) => { const cls = closed || i < idx ? 'done' : i === idx ? `now ${state}` : ''; return `<div class="step ${cls}" role="listitem" ${tipAttr([l.title, `${run.timeline.marks.filter((m) => m.lane === l.key && m.kind === 'step').length} step(s) recorded`, gates(l.key)])}><span class="c">${closed || i < idx ? '✓' : i + 1}</span><span class="l">${esc(l.title)}</span>${gates(l.key) ? `<span class="g">${esc(gates(l.key))}</span>` : ''}</div>`; }).join('')}</div>`;
}
function miniSteps(run) {
  if (!run || run.legacy || !run.timeline?.lanes?.length) return '';
  const lanes = run.timeline.lanes;
  const idx = Math.max(0, lanes.indexOf(currentLane(run)));
  const closed = ['done', 'partial', 'abandoned'].includes(run.status);
  return `<span class="steps" ${tipAttr([`${pbName(run.playbook)}: phase ${idx + 1} of ${lanes.length}`, lanes.map((l) => l.title).join(' → ')])}>${lanes.map((l, i) => `<span class="${closed || i < idx ? 'done' : i === idx ? 'now' : ''}"></span>`).join('')}<em>${esc(closed ? STATUS[run.status]?.[2] ?? run.status : lanes[idx]?.title ?? '')}</em></span>`;
}

function niceMax(v) { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); const f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
const topRounded = (x, y, w, h, r) => { r = Math.min(r, w / 2, h); return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`; };

/** Vertical stacked bars, one y axis, legend for 2+ series, table view. */
function stackedBars(rows, series, { height = 220, fmt = tok } = {}) {
  if (!rows.length || rows.every((r) => series.every((s) => !r.values[s.key]))) return empty('No data in this range.');
  const W = 960, H = height, L = 52, B = 26, T = 10, R = 8;
  const totals = rows.map((r) => series.reduce((n, s) => n + (r.values[s.key] || 0), 0));
  const max = niceMax(Math.max(...totals));
  const bw = (W - L - R) / rows.length;
  const barW = Math.max(4, Math.min(42, bw * 0.62));
  const y = (v) => T + (H - T - B) * (1 - v / max);
  let svg = '';
  for (let i = 0; i <= 4; i++) { const v = (max / 4) * i; svg += `<line class="${i ? 'grid-line' : 'base'}" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${esc(fmt(v))}</text>`; }
  rows.forEach((r, i) => {
    const x = L + bw * i + (bw - barW) / 2;
    let acc = 0;
    const segs = series.filter((s) => r.values[s.key] > 0);
    segs.forEach((s, j) => {
      const v = r.values[s.key];
      const y0 = y(acc), y1 = y(acc + v);
      const h = Math.max(1, y0 - y1 - (j ? 2 : 0));
      const tip = tipAttr([`${fmt(v)}  ${s.name}`, `${r.label} · total ${fmt(totals[i])}`]);
      svg += j === segs.length - 1 ? `<path d="${topRounded(x, y1, barW, h, 4)}" fill="${s.color}" ${tip}/>` : `<rect x="${x}" y="${y1}" width="${barW}" height="${h}" fill="${s.color}" ${tip}/>`;
      acc += v;
    });
    if (rows.length <= 16 || i % Math.ceil(rows.length / 16) === 0) svg += `<text x="${x + barW / 2}" y="${H - 8}" text-anchor="middle">${esc(r.label)}</text>`;
  });
  const legend = series.length > 1 ? `<div class="legend">${series.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}</div>` : '';
  const table = `<details class="table-view"><summary>Table view</summary><div class="table-wrap"><table><thead><tr><th>Day</th>${series.map((s) => `<th class="num">${esc(s.name)}</th>`).join('')}<th class="num">Total</th></tr></thead><tbody>${rows.map((r, i) => `<tr><td>${esc(r.label)}</td>${series.map((s) => `<td class="num">${esc(fmt(r.values[s.key] || 0))}</td>`).join('')}<td class="num">${esc(fmt(totals[i]))}</td></tr>`).join('')}</tbody></table></div></details>`;
  return `${legend}<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Bar chart by day">${svg}</svg>${table}`;
}
function hbars(items, { fmt = tok } = {}) {
  if (!items.length) return empty('Nothing yet.');
  const m = Math.max(...items.map((i) => i.value), 1);
  return items.map((i) => `<div class="hbar" ${tipAttr([fmt(i.value), i.tip ?? i.label])}><div class="lbl">${i.href ? link(i.href, i.label) : esc(i.label)}</div><div><div class="bar" style="width:${Math.max(0.5, (100 * i.value) / m)}%"></div></div><div class="val">${esc(fmt(i.value))}</div></div>`).join('');
}

/** The stage timeline of a playbook run (slice 5): one bar per phase, from its first to its last event, coloured by
 *  status; a phase still open extends to now (amber while it waits for the owner). Hover lists what ran in it. */
const PHASE_ST = table({ done: ['done', 'done'], current: ['current', 'running'], waiting: ['waiting', 'waiting for you'], failed: ['failed', 'gate failed'], blocked: ['failed', 'blocked'], skipped: ['skipped', 'skipped'], upcoming: ['upcoming', 'not reached'] });
function stageGantt(run) {
  const phases = run?.timeline?.phases ?? [];
  if (!phases.length || phases.every((p) => !p.start)) return '';
  const closed = ['done', 'partial', 'abandoned'].includes(run.status);
  const starts = phases.map((p) => ms(p.start)).filter(Number.isFinite);
  const t0 = Math.min(ms(run.started) || Infinity, ...starts);
  // The work period gets the bar; a run still open shows the time since its last event as a fixed tail, so ten minutes of
  // work are not a sliver next to a night of waiting.
  const t1 = Math.max(...phases.map((p) => ms(p.end)).filter(Number.isFinite));
  const span = Math.max(60000, t1 - t0);
  const WORK = closed ? 100 : 80;
  const pos = (t) => Math.max(0, Math.min(WORK, (WORK * (ms(t) - t0)) / span));
  const marks = run.timeline.marks;
  const rows = phases.map((p) => {
    const [cls, label] = PHASE_ST[p.status] ?? ['upcoming', p.status];
    const open = p.status === 'current' || p.status === 'waiting' || p.status === 'blocked';
    const inPhase = marks.filter((m) => m.lane === p.key && (m.kind === 'step' || m.kind === 'gate'));
    const tip = [`${p.title}: ${label}`, ...inPhase.slice(0, 12).map((m) => `${m.kind === 'gate' ? '◆' : '•'} ${m.label}${m.result ? ` ${m.result}` : ''}${m.detail ? `: ${String(m.detail).slice(0, 70)}` : ''}`), inPhase.length > 12 ? `… ${inPhase.length - 12} more` : ''];
    const work = p.start ? Math.max(0, Math.round((ms(p.end) - ms(p.start)) / 60000)) : null;
    const bar = p.start ? `<span class="g-bar ${cls}" style="left:${pos(p.start)}%;width:${Math.max(1.2, pos(p.end) - pos(p.start))}%" ${tipAttr(tip)}></span>` : '';
    const ext = p.start && open ? `<span class="g-ext ${cls}" style="left:${pos(p.end)}%;width:${Math.max(0, 100 - pos(p.end))}%" ${tipAttr([`${label} since ${clock(p.end)}`, `${dur(minsSince(p.end))} so far`])}></span>` : '';
    const gates = p.gates.map((g) => `${g.id} ${g.result === 'pass' ? '✓' : g.result === 'fail' ? '✕' : '⏸'}`).join(' · ');
    const summary = p.start ? `${plural(p.steps, 'step')}${gates ? ` · ${gates}` : ''} · ${dur(work)}${open ? ` · ${label} ${dur(minsSince(p.end))}` : ''}` : label;
    return `<div class="g-row ${cls}"><div class="g-l">${esc(p.title)}</div><div class="g-t">${bar}${ext}</div><div class="g-s">${esc(summary)}</div></div>`;
  }).join('');
  const fmt = (d) => (span < 20 * 3600000 ? d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit' }));
  const ticks = [0, 0.5, 1].map((f) => `<span style="left:${f * WORK}%">${esc(fmt(new Date(t0 + span * f)))}</span>`).join('')
    + (closed ? '' : `<span style="left:100%">${esc(`now (${dur(Math.round((Date.now() - t1) / 60000))} later)`)}</span>`);
  return `<div class="gantt">${rows}<div class="g-row g-axisrow"><div class="g-l"></div><div class="g-axis">${ticks}</div><div class="g-s"></div></div></div>
    <div class="legend" style="padding:8px 0 0"><span><i style="background:var(--s1)"></i>done</span><span><i style="background:var(--s3)"></i>running</span><span><i style="background:var(--warning)"></i>waiting for you</span><span><i style="background:var(--critical)"></i>gate failed or blocked</span><span class="muted">hover a bar for the steps and gates of that phase</span></div>`;
}

/** "What ran", per day, newest first: one block per session with its time, outcome, what it expects from you and the
 *  chips of what ran (skills, subagents, checks, commits). Works for every subject, with or without a playbook run. */
function journal(sessions) {
  const list = sessions.slice().sort((a, b) => ms(b.started) - ms(a.started));
  if (!list.length) return empty('No session recorded on this subject.');
  const { items, pager } = pageOf('journal', list);
  let day = null;
  let html = '';
  const hm = (t) => new Date(ms(t)).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  for (const x of items) {
    const d = dayOf(x.started);
    if (d !== day) { day = d; html += `<div class="jday">${esc(new Date(ms(x.started)).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }))}</div>`; }
    const st = sessionState(x);
    const outcome = x.live ? pill(st) : x.ran?.checks.last === 'red' ? pill('fail', 'ended with a red check') : x.ran?.agents.error ? pill('partial', 'a subagent failed') : pill('ok', 'finished');
    const linkTag = x.linkKind === 'confirmed' ? '<span class="pill link-confirmed">worked on this run</span>' : x.linkKind === 'probable' ? '<span class="pill link-probable">probably this run</span>' : '';
    html += `<div class="jitem"><div class="jtime">${esc(hm(x.started))}–${x.live ? 'now' : esc(hm(x.ended ?? x.last))}<span>${esc(dur(x.active_min))} active</span></div>
      <div class="jbody"><div class="title">${link(href.session(x.id), sesName(x))} ${outcome} ${linkTag}</div>
      <div class="meta"><span>${esc(termName(x))}</span><span class="sep">${esc(tok(x.tokens_new ?? x.tokens_total))} ${x.tokens_new != null ? 'new' : ''} tokens</span>${openBtn(x) ? `<span class="sep">${openBtn(x)}</span>` : ''}</div>
      ${ranChips(x.ran)}
      ${x.live && st === 'idle' && sessionAsks(x) ? `<div class="say" style="margin-top:6px">${esc(sessionAsks(x, 260))}</div>` : ''}</div></div>`;
  }
  return `<div class="journal">${html}</div>${pager}`;
}

// --- shared blocks ------------------------------------------------------------------------------------------------------

function sessionTile(x) {
  const st = sessionState(x);
  const running = x.agents.filter((a) => !['ok', 'error', 'stopped', 'recovered'].includes(a.result) && !a.ended);
  const row = S.snap.subjects.find((r) => r.project === x.project && r.subject === x.subject);
  const onRun = sessionRun(x);
  const asks = st !== 'busy' ? sessionAsks(x, 220) : '';
  return `<section class="tile ${st === 'busy' ? 'busy' : ''}">
    <div class="tile-head"><div class="who"><div class="name">${link(href.session(x.id), sesName(x))}</div><div class="what">${esc(termName(x))} · ${esc(projName(x.project))}</div><div class="what">${x.subject ? `${kindChip(row?.kind ?? 'ticket')} ${link(href.ticket(x.project, x.subject), subjectTitle(row ?? x))}` : '<span class="muted">no subject yet</span>'}</div>${onRun ? `<div class="what">${link(href.run(onRun.run.id), `▸ ${onRun.text}`)}${onRun.link === 'probable' ? ' <span class="muted">(probable)</span>' : ''}</div>` : ''}</div>${ring(x.peak_context, x.context_window)}</div>
    <div class="doing ${st === 'idle' ? 'wait' : ''}">${st === 'busy' ? '<span class="spin" aria-hidden="true"></span>' : st === 'idle' ? '⏸' : '☾'}<span>${esc(sessionSays(x))}</span></div>
    ${asks ? `<div class="say">${esc(asks)}</div>` : ''}
    ${openBtn(x) ? `<div>${openBtn(x)}</div>` : ''}
    ${running.length ? `<div class="agent-chips">${running.map((a) => `<span class="agent-chip" ${tipAttr([a.desc ?? a.type, `started ${ago(a.started)}`])}><span class="spin" aria-hidden="true"></span>${esc(a.type)} · ${esc((a.desc ?? '').slice(0, 34))}</span>`).join('')}</div>` : ''}
    <div class="tile-foot"><div class="stats"><span><b>${esc(dur(x.active_min))}</b> active</span><span><b>${esc(tok(x.tokens_new ?? x.tokens_total))}</b> ${x.tokens_new != null ? 'new tokens' : 'tokens'}</span><span>${esc(plural(x.agents.length, 'subagent'))}</span>${x.commits.length ? `<span>${esc(plural(x.commits.length, 'commit'))}</span>` : ''}</div>${spark(x.activity?.buckets)}</div>
  </section>`;
}

function workCard(row) {
  const lane = laneOfRow(row);
  const run = taskRuns(row).at(-1);
  return `<article class="wcard ${lane === 'needs' ? 'needs' : lane === 'working' ? 'working' : lane === 'finished' ? 'finished' : ''}">
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${kindChip(row.kind)}${run?.playbook ? `<span class="kind">· ${esc(pbName(run.playbook))}</span>` : ''}${row.outcome && row.outcome.value !== 'open' ? outcomeBadge(row.outcome) : ''}<span style="margin-left:auto" class="count">${esc(projName(row.project))}</span></div>
    <div class="t">${link(href.ticket(row.project, row.subject), subjectTitle(row))}${row.title ? ` <span class="count tech">${esc(row.subject)}</span>` : ''}</div>
    <div class="s">${esc(rowSays(row))}</div>
    ${progressBar(row, { mini: true })}
    ${run && !run.legacy ? miniSteps(run) : ''}
    ${(() => { const t = taskTotals(row); return `<div class="f">${t.live ? `<span class="badge live">${t.live} open</span>` : ''}<span>${esc(ago(row.last))}</span><span>${esc(tok(t.tokens))} ${t.split ? 'new tokens' : 'tokens'}</span><span>${plural(t.sessions, 'session')}</span>${t.commits ? `<span>${plural(t.commits, 'commit')}</span>` : ''}${t.alerts ? `<span class="badge">${plural(t.alerts, 'alert')}</span>` : ''}</div>`; })()}
  </article>`;
}

function alertList(all, key = 'alerts') {
  const { items: list, pager } = pageOf(key, all);
  return alertRows(list) + pager;
}
function alertRows(list) {
  if (!list.length) return empty('Nothing needs a look.');
  const ses = new Map(S.snap.sessions.map((x) => [x.id, x]));
  return `<div class="list">${list.map((a) => {
    const target = a.run ? href.run(a.run) : a.session ? href.session(a.session) : a.subject ? href.ticket(a.project, a.subject) : href.project(a.project);
    return `<a class="row" href="${esc(target)}">${sevBadge(a.severity)}<div class="main"><div class="title">${esc(a.title)}</div><div class="meta"><span>${esc(projName(a.project))}</span>${a.subject ? `<span class="sep">${esc(a.subject)}</span>` : ''}${a.session ? `<span class="sep">${esc(sesName(ses.get(a.session) ?? { id: a.session }))}</span>` : ''}${tech(`<span class="sep mono">${esc(a.id)}</span>`)}</div></div><div class="side">${esc(ago(a.since))}</div></a>`;
  }).join('')}</div>`;
}

// --- views ------------------------------------------------------------------------------------------------------------

function rail() {
  const s = S.snap;
  const route = location.hash || '#/';
  const item = (h, ico, text, right = '') => `<a class="nav-item${route === h || (h !== '#/' && route.startsWith(`${h}/`)) ? ' active' : ''}" href="${esc(h)}"><span class="nav-ico" aria-hidden="true">${ico}</span><span class="grow">${esc(text)}</span>${right}</a>`;
  const top = s.alerts.filter((a) => a.severity === 'critical' || a.severity === 'high').length;
  const needs = s.runs.filter((r) => r.waiting).length + s.sessions.filter((x) => sessionState(x) === 'idle').length;
  const projects = [...s.projects].sort((a, b) => (b.live - a.live) || (ms(b.last) - ms(a.last)) || a.id.localeCompare(b.id));
  const active = projects.filter((p) => p.subjects || p.live);
  const quiet = projects.filter((p) => !p.subjects && !p.live);
  const projItem = (p) => item(href.project(p.id), '◧', projName(p.id), `${projBadge(p.id)}${p.live ? `<span class="badge live" title="open sessions">${p.live}</span>` : ''}`);
  $('#rail').innerHTML = `
    <div class="brand"><div class="brand-mark" aria-hidden="true">◎</div><div>Cockpit<small>your agents, live</small></div></div>
    <nav class="nav-group" aria-label="Views"><h4>Views</h4>
      ${item('#/', '◉', 'Now', needs ? `<span class="badge" title="waiting for you">${needs}</span>` : '')}
      ${item('#/work', '▦', 'Work board')}
      ${item('#/alerts', '⚑', 'Alerts', top ? `<span class="badge critical">${top}</span>` : '')}
      ${item('#/tokens', '▤', 'Tokens')}
      ${item('#/analytics', '◔', 'Analytics')}
    </nav>
    <nav class="nav-group" aria-label="Projects"><h4>Projects</h4>${active.map(projItem).join('')}${quiet.length ? `<div class="tech">${quiet.map(projItem).join('')}</div>` : ''}</nav>
    <div class="rail-foot">Updated ${esc(clock(s.generated))}${s.skipped.length ? tech(` · <span title="${esc(s.skipped.map((x) => `${x.file}: ${x.error}`).join('\n'))}">${s.skipped.length} file(s) skipped</span>`) : ''}<br>Read-only · on this machine only</div>`;
  const opts = [...s.subjects.map((x) => x.title ?? x.subject), ...s.sessions.filter((x) => x.name).map((x) => x.name)];
  $('#q-list').innerHTML = [...new Set(opts)].slice(0, 800).map((o) => `<option value="${esc(o)}">`).join('');
}

function viewNow() {
  const s = S.snap;
  const k = s.kpis;
  const busy = s.sessions.filter((x) => x.status === 'busy');
  const idle = s.sessions.filter((x) => sessionState(x) === 'idle');
  const dormant = s.sessions.filter((x) => sessionState(x) === 'dormant');
  const waitingRuns = s.runs.filter((r) => r.waiting);
  const needs = [...waitingRuns.map((r) => ({ since: r.waiting.since ?? r.updated, r })), ...idle.map((x) => ({ since: x.status_since, x }))].sort((a, b) => ms(a.since) - ms(b.since));
  const lastSeen = Number(store.get('cockpit.lastSeen', Date.now() - 12 * 3600000));
  // On Now: serious alerts about open work, or raised since the last look; the Alerts page keeps every one.
  const openWork = (a) => (a.run && s.runs.some((r) => r.id === a.run && !['done', 'partial', 'abandoned'].includes(r.status))) || (a.session && s.sessions.some((x) => x.id === a.session && x.live));
  const top = s.alerts.filter((a) => (a.severity === 'critical' || a.severity === 'high') && (openWork(a) || ms(a.since) > lastSeen));
  const minor = s.alerts.length - top.length;
  const finished = s.sessions.filter((x) => !x.live && ms(x.ended ?? x.last) > lastSeen && (S.details || (x.subject && !/^adhoc-/.test(x.subject))));
  const today = s.sessions.filter((x) => dayOf(x.started) === dayOf(Date.now()));
  const newToday = today.reduce((n, x) => n + (x.tokens_new ?? 0), 0);
  const known = today.filter((x) => x.tokens_new != null).length;
  const needRow = (n) => {
    if (n.r) {
      const r = n.r; const row = s.subjects.find((x) => x.project === r.project && x.subject === r.subject); const w = r.waiting;
      return `<a class="row" href="${esc(href.run(r.id))}" style="align-items:flex-start"><span class="sev medium" aria-hidden="true">?</span><div class="main"><div class="title">${esc(subjectTitle(row ?? r))}</div>
        <div class="meta"><span>${esc(pbName(r.playbook))}</span><span class="sep">${esc(runSays(r))}</span></div>
        ${w.items?.length ? `<div class="say" style="margin-top:4px">${esc(w.sheet_title ?? w.sheet_file ?? 'Sheet')}: ${plural(w.items.length, 'decision')}: ${esc(w.items.slice(0, 2).map((i) => cut(i, 90)).join('  '))}${w.items.length > 2 ? ' …' : ''}</div>` : w.open?.[0] ? `<div class="say" style="margin-top:4px">${esc(w.open[0])}</div>` : ''}
        ${w.answer_hint ? `<div class="meta" style="margin-top:2px"><span>${esc(cut(w.answer_hint, 140))}</span></div>` : ''}</div>
        <div class="side">${pill('waiting-human', 'answer needed')}<div class="count">${esc(projName(r.project))}</div></div></a>`;
    }
    const x = n.x; const row = s.subjects.find((r) => r.project === x.project && r.subject === x.subject); const onRun = sessionRun(x);
    const open = openBtn(x);
    return `${open ? '<div class="open-row">' : ''}<a class="row" href="${esc(href.session(x.id))}" style="align-items:flex-start"><span class="sev low" aria-hidden="true">⏸</span><div class="main"><div class="title">${esc(sesName(x))}</div>
      <div class="meta"><span>${esc(termName(x))}</span><span class="sep">${esc(subjectTitle(row ?? x))}</span>${onRun ? `<span class="sep">${esc(onRun.text)}</span>` : ''}<span class="sep">idle ${esc(dur(minsSince(x.status_since)))}</span></div>
      ${sessionAsks(x) ? `<div class="say" style="margin-top:4px">${esc(sessionAsks(x, 240))}</div>` : ''}</div>
      <div class="side">${pill('idle', x.asking?.length ? 'question for you' : 'reply needed')}<div class="count">${esc(projName(x.project))}</div></div></a>${open ? `<div class="open-act">${open}</div></div>` : ''}`;
  };
  const NEED_MAX = 6;
  return `
    <div class="page-head"><div><h1>Now</h1><div class="summary-line" style="margin-top:6px">
      <span><a href="#working">${plural(busy.length, 'session')}</a> working</span>
      <span><a href="#needs">${needs.length}</a> waiting for you</span>
      <span><a href="#look">${plural(top.length, 'serious alert')}</a> on open or new work</span>
      <span><b>${esc(tok(newToday))}</b> new tokens in sessions started today${known < today.length ? tech(` <span class="muted">(${today.length - known} sessions without a split)</span>`) : ''}</span>
    </div></div></div>
    <div class="section-title" id="working"><h2>Working now</h2><span class="hint">live, refreshed every few seconds</span></div>
    ${busy.length ? `<div class="tiles">${busy.map(sessionTile).join('')}</div>` : `<div class="card">${empty('No session is working right now.')}</div>`}
    <div class="grid g-2">
      <div class="grid">
        <div class="section-title" id="needs"><h2>Waiting for you</h2><span class="hint">longest wait first</span></div>
        ${card('', needs.length ? (() => { const p = pageOf('needs', needs, NEED_MAX); return `<div class="list">${p.items.map(needRow).join('')}</div>${p.pager}`; })() : empty('Nothing waits for you.'), { flush: true, cls: 'no-head' })}
        ${dormant.length ? `<div>${reveal('dormant', plural(dormant.length, 'asleep session'))}</div>${shown('dormant') ? `<div class="tiles">${dormant.map(sessionTile).join('')}</div>` : ''}` : ''}
        <div class="section-title"><h2>Finished since you last looked</h2><span class="hint">since ${esc(clock(lastSeen))}</span><div class="right"><button class="btn" id="seen">Mark as seen</button></div></div>
        ${card('', finished.length ? `<div class="list">${pageOf('finished', finished).items.map((x) => { const row = s.subjects.find((r) => r.project === x.project && r.subject === x.subject); const n = row?.notes?.at(-1); return `<a class="row" href="${esc(href.session(x.id))}"><div class="main"><div class="title">${esc(subjectTitle(row ?? x))} <span class="count">· ${esc(sesName(x))}</span></div><div class="meta"><span>${esc(dur(x.active_min))} of work</span><span class="sep">${esc(tok(x.tokens_new ?? x.tokens_total))} ${x.tokens_new != null ? 'new' : ''} tokens</span>${x.commits.length ? `<span class="sep">${plural(x.commits.length, 'commit')}</span>` : ''}${tech(x.flags.map((f) => `<span class="sep">${esc(f.replaceAll('_', ' '))}</span>`).join(''))}</div></div><div class="side">${n ? pill(n.result) : ''}<div class="count">${esc(ago(x.ended ?? x.last))}</div></div></a>`; }).join('')}</div>${pageOf('finished', finished).pager}` : empty('Nothing new since your last look.'), { flush: true, cls: 'no-head' })}
      </div>
      <div class="grid">
        <div class="section-title" id="look"><h2>Needs a look</h2><span class="hint">serious, on open work or new since your last look</span>${minor ? `<div class="right"><a class="chip" href="#/alerts">${minor} more in Alerts</a></div>` : ''}</div>
        ${card('', alertList(top, 'now-alerts'), { flush: true, cls: 'no-head' })}
        <div class="grid g-kpi" style="grid-template-columns:repeat(2,minmax(0,1fr))">${kpi('Active time today', dur(k.active_min_today), plural(k.sessions_today, 'session'))}${kpi('Commits today', String(k.commits_today))}</div>
      </div>
    </div>`;
}

function boardControls(withProject = true) {
  const s = S.snap;
  const groups = [['status', 'Status'], ['project', 'Project'], ['kind', 'Kind'], ['playbook', 'Playbook'], ['plan', 'Plan / feature']];
  const projects = [...new Set(s.subjects.map((r) => r.project))].sort();
  return `<div class="filters"><span class="count">Group by</span><div class="seg" role="group" aria-label="Group by">${groups.map(([v, l]) => `<button class="${S.group === v ? 'on' : ''}" data-group="${v}">${l}</button>`).join('')}</div>
    ${withProject ? `<select id="f-project" aria-label="Project"><option value="all">All projects</option>${projects.map((p) => `<option value="${esc(p)}"${S.project === p ? ' selected' : ''}>${esc(projName(p))}</option>`).join('')}</select>` : ''}
    <input id="f-q" placeholder="Filter by name" value="${esc(S.q)}" aria-label="Filter">
    <button class="chip${S.adhoc ? ' on' : ''}" data-toggle="adhoc">${S.adhoc ? '✓ ' : ''}Ad hoc work</button>
    <button class="chip${S.older ? ' on' : ''}" data-toggle="older" title="Tasks quiet for ${esc(S.snap.limits?.horizonDays ?? 14)} days or more">${S.older ? '✓ ' : ''}History</button></div>`;
}

function board(rows) {
  const q = S.q.toLowerCase();
  rows = rows.filter((r) => !q || subjectTitle(r).toLowerCase().includes(q) || r.subject.toLowerCase().includes(q));
  const COLS = [['working', 'Working', 'var(--accent)'], ['needs', 'Needs you', 'var(--warning)'], ['stalled', 'Stalled · no result yet', 'var(--s4)'], ['finished', 'Finished', 'var(--good)'], ['older', 'History', 'var(--surface-3)']];
  const sortRows = (list) => list.sort((a, b) => ms(b.last) - ms(a.last));
  if (S.group === 'status') {
    const cols = COLS.filter(([k]) => k !== 'older' || S.older);
    return `<div class="board" style="grid-template-columns:repeat(${cols.length}, minmax(250px, 1fr))">${cols.map(([k, l, c]) => { const list = sortRows(rows.filter((r) => laneOfRow(r) === k)); return `<div class="col"><div class="col-head"><span class="dot" style="background:${c}"></span>${esc(l)}<span class="count">${list.length}</span></div>${list.length ? (() => { const p = pageOf(`col-${k}`, list, 8); return `${p.items.map(workCard).join('')}${p.pager}`; })() : '<div class="empty">Nothing here</div>'}</div>`; }).join('')}</div>`;
  }
  const keyOf = { project: (r) => projName(r.project), kind: (r) => (KIND[r.kind] ?? KIND.ticket)[0], playbook: (r) => pbName(runsOf(r).at(-1)?.playbook) || 'No playbook run', plan: (r) => (r.kind === 'plan' ? `Core plan · ${subjectTitle(r)}` : r.kind === 'ticket' ? (r.parent?.title ? `Feature · ${r.parent.title}` : `Tickets without a feature · ${projName(r.project)}`) : (KIND[r.kind] ?? KIND.ticket)[0]) }[S.group];
  rows = rows.filter((r) => S.older || laneOfRow(r) !== 'older');
  const groups = new Map();
  for (const r of sortRows(rows)) { const k = keyOf(r); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
  if (!groups.size) return `<div class="card">${empty('No work matches.')}</div>`;
  return [...groups.entries()].sort((a, b) => ms(b[1][0].last) - ms(a[1][0].last)).map(([k, list]) => `<details class="group" open><summary>${esc(k)} <span class="count">${list.length}</span>${list.some((r) => laneOfRow(r) === 'needs') ? ' <span class="pill wait">needs you</span>' : ''}${list.some((r) => laneOfRow(r) === 'working') ? ' <span class="pill busy">working</span>' : ''}</summary>${(() => { const p = pageOf(`grp-${k}`, list, 12); return `<div class="cards">${p.items.map(workCard).join('')}</div>${p.pager}`; })()}</details>`).join('');
}

function viewWork() {
  const rows = visibleRows().filter((r) => S.project === 'all' || r.project === S.project);
  return `<div class="page-head"><div><h1>Work board</h1><div class="sub">Every ticket, plan, PR and branch your agents touched, organised the way you choose.</div></div></div>
    ${boardControls()}${board(rows)}`;
}

function viewAlerts() {
  const s = S.snap;
  const list = s.alerts.filter((a) => (S.sev === 'all' ? true : S.sev === 'top' ? a.severity === 'critical' || a.severity === 'high' : a.severity === S.sev || a.id === S.sev));
  const chip = (v, label, n) => `<button class="chip${S.sev === v ? ' on' : ''}" data-sev="${esc(v)}">${esc(label)} <span class="count">${n}</span></button>`;
  const ids = [...new Set(s.alerts.map((a) => a.id))].sort();
  return `<div class="page-head"><div><h1>Alerts</h1><div class="sub">Raised from what the stores say now. A run waiting longer than ${s.limits.waitMin} min, an active run with no session for ${s.limits.staleMin} min, a context over ${Math.round(s.limits.contextShare * 100)} %; session alerts look back ${s.limits.alertLookbackHours} h.</div></div></div>
    <div class="filters">${chip('top', 'Critical and high', s.alerts.filter((a) => a.severity === 'critical' || a.severity === 'high').length)}${chip('medium', 'Medium', s.alerts.filter((a) => a.severity === 'medium').length)}${chip('low', 'Minor', s.alerts.filter((a) => a.severity === 'low').length)}${chip('all', 'All', s.alerts.length)}${tech(ids.map((id) => chip(id, id.replace('ALR-', '').toLowerCase(), s.alerts.filter((a) => a.id === id).length)).join(''))}</div>
    ${card('Alerts', alertList(list), { hint: `${list.length} shown`, flush: true })}
    ${(s.alerts_resolved ?? []).length ? `<div>${reveal('alerts-resolved', `${plural(s.alerts_resolved.length, 'alert')} resolved by later work`)}</div>${shown('alerts-resolved') ? card('Resolved by later work', `<div class="list">${s.alerts_resolved.map((a) => `<div class="row">${sevBadge(a.severity)}<div class="main"><div class="title">${esc(a.title)}</div><div class="meta"><span>${esc(a.subject ?? '')}</span><span class="sep">resolved: ${esc(a.resolved_by)}</span></div></div><div class="side">${esc(ago(a.since))}</div></div>`).join('')}</div>`, { flush: true }) : ''}` : ''}
    ${(s.alerts_quality ?? []).length ? `<div>${reveal('alerts-quality', `${plural(s.alerts_quality.length, 'quality signal')} (friction, no check, unfiled): for analytics, not action`)}</div>${shown('alerts-quality') ? card('Quality signals', alertList(s.alerts_quality, 'alerts-q'), { flush: true }) : ''}` : ''}`;
}

function viewProject(id) {
  const s = S.snap;
  const p = s.projects.find((x) => x.id === id);
  if (!p) return empty(`No project ${id}.`);
  const all = s.subjects.filter((r) => r.project === id && !r.alias_of);
  const rows = all.filter((r) => S.adhoc || S.details || r.kind !== 'adhoc');
  const lanes = all.map(laneOfRow);
  const count = (k) => lanes.filter((l) => l === k).length;
  const days = lastDays(14);
  const ses = s.sessions.filter((x) => x.project === id);
  const daily = days.map((d) => { const xs = ses.filter((x) => dayOf(x.started) === d); return { label: d.slice(5), values: { fresh: xs.reduce((n, x) => n + (x.tokens_new ?? 0), 0) } }; });
  const reads = ses.filter((x) => days.includes(dayOf(x.started))).reduce((n, x) => n + (x.tokens_by?.cache_read ?? 0), 0);
  const flags = ['last_check_red', 'agent_error', 'denied', 'interrupted', 'compacted', 'no_check_after_edit'];
  const heatMax = Math.max(1, ...flags.flatMap((f) => days.map((d) => ses.filter((x) => dayOf(x.started) === d && x.flags.includes(f)).length)));
  const heat = `<div class="heat" style="grid-template-columns: max-content repeat(${days.length}, minmax(14px, 1fr))"><span></span>${days.map((d) => `<span class="day">${esc(d.slice(8))}</span>`).join('')}${flags.map((f) => `<span class="lbl">${esc(f.replaceAll('_', ' '))}</span>${days.map((d) => { const n = ses.filter((x) => dayOf(x.started) === d && x.flags.includes(f)).length; return `<span class="cell" style="${n ? `background:color-mix(in srgb, var(--s1) ${20 + Math.round((80 * n) / heatMax)}%, var(--surface-2))` : ''}" ${tipAttr([`${n} session(s)`, `${f.replaceAll('_', ' ')} · ${d}`])}></span>`; }).join('')}`).join('')}</div>`;
  return `
    <div><div class="crumbs">${link('#/', 'Now')} / project</div>
    <div class="hero"><div><h1>${esc(projName(id))}</h1><div class="status-text">${count('working') ? `${pill('busy', `${count('working')} working`)}` : ''}${count('needs') ? pill('idle', `${count('needs')} need you`) : ''}${count('stalled') ? pill('partial', `${count('stalled')} stalled`) : ''}${count('finished') ? pill('done', `${count('finished')} finished`) : ''}<span class="muted">${plural(all.length, 'subject')} · last activity ${esc(ago(p.last))}</span></div>
    <div class="meta">${p.registered ? '' : 'Work whose folder matches no registered project. '}${p.repos?.length ? `Repositories: ${p.repos.map((r) => esc(r.name !== r.key ? `${r.key} · ${r.name}` : r.key)).join(', ')}. ` : ''}${p.lessons ? `${plural(p.lessons, 'lesson')} waiting for triage in the Vault inbox.` : ''} ${projBadge(id)}</div></div></div></div>
    ${boardControls(false)}
    ${board(rows)}
    <div class="grid g-2">
      ${card('New work per day', stackedBars(daily, [{ key: 'fresh', name: 'new tokens', color: 'var(--s1)' }]), { hint: `last 14 days · plus ${tok(reads)} tokens of context re-read from cache` })}
      <div class="tech">${card('Friction over time', heat, { hint: 'sessions with each flag, by day started' })}</div>
    </div>`;
}

function lastDays(n) { const out = []; for (let i = n - 1; i >= 0; i--) out.push(dayOf(Date.now() - i * 86400000)); return out; }
function dayOf(t) { const d = new Date(ms(t)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }

async function viewTicket(project, subject, runId) {
  const s = S.snap;
  const row = s.subjects.find((x) => x.project === project && x.subject === subject);
  if (!row) return empty(`No subject ${subject} in ${projName(project)}.`);
  // The ticket with its branch aliases (plan 013 D1): their runs, sessions and alerts are the ticket's.
  const runs = taskRuns(row).sort((a, b) => ms(a.started) - ms(b.started));
  const pick = runs.find((r) => r.id === (runId ?? S.pickRun)) ?? runs.at(-1);
  const sessions = taskSessions(row).map((x) => ({ ...x, linkKind: pick ? (x.runs.find((l) => l.run === pick.id)?.link ?? 'subject') : 'subject' })).sort((a, b) => ms(a.started) - ms(b.started));
  const run = pick ? (await detail('run', pick.id)) ?? pick : null;
  const runNo = (r) => /-(r\d+)$/.exec(r.folder)?.[1] ?? r.run ?? '';
  const tabs = runs.length > 1 ? `<div class="seg">${runs.map((r) => `<button class="${r.id === pick.id ? 'on' : ''}" data-run="${esc(r.id)}">${esc(pbName(r.playbook) || r.folder)} ${esc(runNo(r))}</button>`).join('')}</div>` : '';
  const ev = run?.evidence ?? [];
  const evCount = (st) => ev.filter((e) => e.status === st).length;
  const marks = run?.timeline?.marks ?? [];
  const facts = run && !run.legacy ? `<div class="facts"><div class="fact"><b>${marks.filter((m) => m.kind === 'step').length}</b>steps done</div><div class="fact"><b>${marks.filter((m) => m.kind === 'gate' && m.result === 'pass').length}</b>gates passed</div><div class="fact"><b>${evCount('confirmed')}</b>confirmed facts</div><div class="fact"><b>${evCount('probable')}</b>probable</div>${evCount('refuted') ? `<div class="fact"><b>${evCount('refuted')}</b>refuted ideas</div>` : ''}<div class="fact"><b>${(run.side_effects ?? []).length}</b>commits, pushes, PRs</div><div class="fact"><b>${(run.reviews ?? []).length}</b>review rounds</div></div>` : '';
  const budget = run && !run.legacy && (run.estimate_min != null || run.stop_at_min != null) ? (() => {
    const max = Math.max(run.elapsed_min ?? 0, run.stop_at_min ?? 0, run.estimate_min ?? 0, 1) * 1.08;
    const pos = (v) => `${Math.min(100, (100 * v) / max)}%`;
    return `<div class="budget"><div class="track"><div class="fill" style="width:${pos(run.elapsed_min ?? 0)};${run.stop_at_min != null && run.elapsed_min >= run.stop_at_min ? 'background:var(--critical)' : ''}"></div>${run.estimate_min != null ? `<div class="mark" style="left:${pos(run.estimate_min)}" title="estimate"></div>` : ''}${run.stop_at_min != null ? `<div class="mark stop" style="left:${pos(run.stop_at_min)}" title="stop point"></div>` : ''}</div><div class="legend"><span><i style="background:var(--s1)"></i>spent ${esc(dur(run.elapsed_min))}</span><span><i class="line" style="background:var(--ink-2)"></i>estimate ${esc(dur(run.estimate_min))}</span><span><i class="line" style="background:var(--critical)"></i>stop point ${esc(dur(run.stop_at_min))}</span></div></div>`;
  })() : '';
  const TEXT = /\.(?:md|txt|yaml|yml|json|jsonl|log|csv|cjs|mjs|js|ts|tsx|patch|diff)$/i;
  const fileLink = (f) => (TEXT.test(f) ? `<a href="#" data-file="${esc(f)}" data-runid="${esc(run.id)}">${esc(f)}</a>` : `<span>${esc(f)}</span>`);
  const mainFiles = (run?.files ?? []).filter((f) => !/^(work|evidence|subagents)\//.test(f) && !/^(ledger\.jsonl|state\.yaml)$/.test(f));
  const otherFiles = (run?.files ?? []).filter((f) => !mainFiles.includes(f));
  const mentioned = s.sessions.filter((x) => (row.mentioned ?? []).includes(x.id)).sort((a, b) => ms(b.started) - ms(a.started));
  const keys = new Set(taskRows(row).map((r) => r.subject));
  const alerts = s.alerts.filter((a) => a.project === project && keys.has(a.subject) && !(row.mentioned ?? []).includes(a.session) && (S.details || a.severity !== 'low'));
  const keyIsTitle = row.kind !== 'ticket' || !row.title;
  const repos = run && !run.legacy && run.repos?.length ? `<div class="meta" style="margin-top:10px">${run.repos.map((r) => `<span>${esc(repoName(project, r.key))}${r.branch ? ` on <span class="mono">${esc(r.branch)}</span>` : ''}</span>`).join('<span class="sep"></span>')}</div>` : '';
  const evPage = pageOf('evidence', ev);
  return `
    <div><div class="crumbs">${link(href.project(project), projName(project))} / ${esc((KIND[row.kind] ?? KIND.ticket)[0].toLowerCase())}</div>
    <div class="hero"><div style="flex:1;min-width:0">${kindChip(row.kind)}<h1>${keyIsTitle ? esc(subjectTitle(row)) : `<span class="tkey">${esc(row.subject)}</span> ${esc(row.title)}`}</h1>
      <div class="meta">${(() => { const t = taskTotals(row); return t.sessions ? `${plural(t.sessions, 'work session')} · ${esc(dur(t.active))} of agent time · ${plural(t.commits, 'commit')}` : 'no work session recorded'; })()}${row.parent?.title ? ` · feature: ${esc(row.parent.title)}` : ''}${row.title_from === 'tracker' ? tech(' · title from the tracker') : ''}</div></div>
      <div class="actions">${tabs}</div></div></div>
    ${statusCard(row, run, sessions)}
    ${row.milestones?.stepper?.length ? card('Progress', progressBar(row), { right: `${outcomeBadge(row.outcome)}${row.bug ? ' <span class="tag">bug</span>' : ''}${row.tracker_status ? ` <span class="tag">tracker: ${esc(row.tracker_status)}</span>` : ''}` }) : ''}
    ${alerts.length ? card('Needs a look', alertList(alerts), { flush: true }) : ''}
    ${run ? card(run.legacy ? 'Old-format run' : `${pbName(run.playbook)} run ${runNo(run)}`, run.legacy ? `<div class="notice">This run was written before the run contract (state.md, no ledger), so there are no phases to show. Its files are below.</div>` : `${stepper(run)}${run.progress ? `<p class="say" style="margin:16px 0 12px">${esc(run.progress)}</p>` : ''}${budget}${repos}<div style="margin-top:14px">${facts}</div>${stageGantt(run) ? `<h3 class="sub-h">Stages over time</h3>${stageGantt(run)}` : ''}`, { hint: run.legacy ? '' : `started ${clock(run.started)} · updated ${ago(run.updated)}` }) : ''}
    ${run?.waiting ? card('What it waits for from you', `<div class="list"><div class="row"><div class="main"><div class="title">${esc(run.waiting.sheet_title ?? `Your answer at ${run.waiting.gate ?? run.next}`)}</div><div class="meta"><span>gate ${esc(run.waiting.gate ?? run.next)}</span><span class="sep">waiting for ${esc(dur(minsSince(run.waiting.since)))}</span>${run.waiting.sheet_file ? `<span class="sep mono">${esc(run.waiting.sheet_file)}</span>` : ''}</div></div>${run.waiting.sheet_file ? `<button class="btn primary" data-file="${esc(run.waiting.sheet_file)}" data-runid="${esc(run.id)}">Open the sheet</button>` : pill(run.status)}</div>
      ${(run.waiting.items ?? []).map((i) => `<div class="row"><div class="main say">${esc(i)}</div></div>`).join('')}
      ${run.waiting.answer_hint ? `<div class="row"><div class="main"><b>How to answer:</b> ${esc(run.waiting.answer_hint)}</div></div>` : ''}
      ${(run.handoff?.open ?? []).map((o) => `<div class="row"><div class="main muted">Open: ${esc(o)}</div></div>`).join('')}
      ${(() => { const asking = sessions.filter((x) => x.live && sessionState(x) === 'idle' && x.linkKind !== 'subject'); return asking.map((x) => `<a class="row" href="${esc(href.session(x.id))}"><div class="main"><div class="title">Reply in ${esc(termName(x))}</div><div class="meta">${esc(sessionAsks(x, 300) || sessionSays(x))}</div></div>${pill('idle', 'answer there')}</a>`).join(''); })()}</div>`, { flush: true }) : ''}
    ${card('What happened', `${progressTimeline(row)}
      ${mentioned.length ? `<div class="fold">${reveal('mentioned', `${plural(mentioned.length, 'other session')} only mentioned this ticket`)}${shown('mentioned') ? `<div class="list" style="margin-top:8px">${mentioned.map((x) => `<a class="row" href="${esc(href.session(x.id))}"><div class="main"><div class="title">“${esc(sesName(x))}”</div><div class="meta"><span>${esc(clock(x.started))}</span><span class="sep">${esc(x.relation_why ?? 'only mentioned it')}</span></div></div></a>`).join('')}</div>` : ''}</div>` : ''}
      <div class="fold">${reveal('ticket-tech', 'technical details of each session')}${shown('ticket-tech') ? `<div style="margin-top:10px">${journal(sessions)}</div>` : ''}</div>`, { hint: run && !run.legacy ? 'newest first · solid stages were recorded by the run, dashed ones inferred from a session' : 'newest first · no playbook run: the stages are inferred from what each session did (dashed)' })}
    ${row.notes.length ? card('Outcome notes', `<div class="list">${row.notes.slice().reverse().map((n) => `<div class="row"><div class="main"><div class="meta"><span>${esc(clock(n.ts))}</span></div>${n.title ? `<div class="title">${esc(n.title)}</div>` : ''}${n.did ? `<div class="say">${esc(n.did)}</div>` : ''}${n.left ? `<div class="say"><b>Left:</b> ${esc(n.left)}</div>` : ''}${n.wrong ? `<div class="say"><b>Went wrong:</b> ${esc(n.wrong)}</div>` : ''}${n.lesson ? `<div class="say"><b>Lesson:</b> ${esc(n.lesson)}</div>` : ''}</div>${pill(n.result)}</div>`).join('')}</div>`, { flush: true }) : ''}
    ${run && ev.length ? card('Evidence', `${shown('evidence') ? `${evPage.pager}<div class="list">${evPage.items.map((e) => `<div class="row"><div class="main"><div class="say">${esc(e.claim)}</div>${tech(`<div class="meta mono">${esc(e.id)} · ${esc(e.artifact ?? '')}</div>`)}</div><div class="side">${pill(e.status)}</div></div>`).join('')}</div>` : ''}<div style="padding:10px 16px">${reveal('evidence', `${ev.length} evidence records`)}</div>`, { flush: true, hint: `${evCount('confirmed')} confirmed · ${evCount('probable')} probable · ${evCount('refuted')} refuted` }) : ''}
    ${run?.files?.length ? card('Run files', `<div class="files">${mainFiles.map(fileLink).join('')}</div>${otherFiles.length ? `${shown('files') ? `<div class="files">${otherFiles.map(fileLink).join('')}</div>` : ''}<div style="padding:0 16px 12px">${reveal('files', `${otherFiles.length} evidence and working files`)}</div>` : ''}`, { flush: true, hint: 'opens as plain text' }) : ''}`;
}

async function viewSession(id) {
  const lite = S.snap.sessions.find((x) => x.id === id);
  if (!lite) return empty('This session is not in the snapshot.');
  const x = { ...lite, ...((await detail('session', id)) ?? {}) };
  const row = S.snap.subjects.find((r) => r.project === x.project && r.subject === x.subject);
  const st = sessionState(x);
  const agPage = pageOf('agents', x.agents);
  const agents = x.agents.length ? `<div class="table-wrap"><table><thead><tr><th>Subagent</th><th>Result</th><th class="num">Minutes</th><th class="num">Tokens</th></tr></thead><tbody>${agPage.items.map((a) => `<tr><td><b>${esc(a.type)}</b><div class="sub">${esc(a.desc ?? '')}${a.by ? tech(` · launched by ${esc(a.by)}`) : ''}</div></td><td>${pill(a.result)}</td><td class="num">${esc(a.active_min ?? '—')}</td><td class="num">${esc(a.tokens != null ? tok(a.tokens) : '—')}</td></tr>`).join('')}</tbody></table></div>${agPage.pager}` : empty('No subagents.');
  const checks = x.checks ?? [];
  const red = checks.filter((c) => c.exit && c.exit !== 0).length;
  const ckPage = pageOf('checks', checks.slice().reverse());
  const checkList = `${ckPage.pager}<div class="list">${ckPage.items.map((c) => `<div class="row"><div class="main"><div class="title mono" style="white-space:normal;font-weight:400">${esc(c.cmd)}</div><div class="meta"><span>${esc(c.kind)}</span><span class="sep">${esc(clock(c.ts))}</span>${c.by ? `<span class="sep">${esc(c.by)}</span>` : ''}</div></div><div class="side">${c.exit === 0 ? pill('ok', 'green') : c.exit == null ? pill('unknown', 'no exit code') : pill('fail', `red · exit ${c.exit}`)}</div></div>`).join('')}</div>`;
  const runLinks = x.runs.length ? x.runs.map((r) => `<a class="row" href="${esc(href.run(r.run))}"><div class="main">${esc(r.run)}</div><span class="pill link-${r.link}">${esc(r.link)}</span></a>`).join('') : empty('Not linked to a playbook run.');
  return `
    <div><div class="crumbs">${link(href.project(x.project), projName(x.project))} / ${x.subject ? link(href.ticket(x.project, x.subject), subjectTitle(row ?? x)) : 'unfiled'} / session</div>
    <div class="hero"><div style="flex:1;min-width:0"><span class="kind">Session</span><h1>${esc(sesName(x))}</h1><div class="status-text">${pill(st)}<span>${esc(sessionSays(x))}</span></div>
      <div class="meta">${esc(termName(x))} · ${esc(clock(x.started))} → ${x.live ? 'still open' : esc(clock(x.ended ?? x.last))} · ${esc(dur(x.active_min))} active · ${esc(plural(x.owner_turns, 'message'))} from you${tech(` · <span class="mono">${esc(x.id)}</span>`)}</div>
      ${(() => { const on = sessionRun(x); return on ? `<div class="meta">Works on ${link(href.run(on.run.id), on.text)}${on.link === 'probable' ? ' <span class="muted">(probable: same subject and time)</span>' : ' <span class="muted">(its tool calls wrote to this run)</span>'}</div>` : ''; })()}</div>
      <div class="actions">${ring(x.peak_context, x.context_window, 76)}${openBtn(x)}<button class="chip" data-copy="${esc(`claude --resume ${x.id}`)}" title="Copy a command that resumes this session">Copy resume command</button></div></div></div>
    ${x.live && (x.ask || x.asking?.length || x.last_text) ? card(st === 'busy' ? 'What it said last' : 'What it expects from you', askBlock(x)) : ''}
    ${card('What this session did', `${x.story ? `<div class="tl-h" style="font-size:15px">${esc(x.story.headline)}<span class="tl-src">${esc(STORY_FROM[x.story.from] ?? '')}</span></div>${x.story.body ? `<div class="tl-b">${esc(x.story.body)}</div>` : ''}` : `<div class="say">${esc(storyOf(x) || sessionSays(x))}</div>`}${(() => { const evs = (row?.milestones?.events ?? []).filter((e) => e.session === x.id); return evs.length ? `<div class="tl-ms">${evs.map(msChip).join('')}</div>` : ''; })()}${!x.live && x.last_text ? `<blockquote class="tl-q"><span class="tl-ql">Its last message</span>${esc(cut(x.last_text, 400))}</blockquote>` : ''}${x.areas?.length ? `<div class="meta" style="margin-top:8px"><span>Edited in ${esc(x.areas.map((a) => `${a.path} (${a.edits})`).join(', '))}</span></div>` : ''}${x.relation === 'mentioned' ? `<p class="muted" style="margin:8px 0 0;font-size:12.5px">Filed under ${esc(x.subject)}, but it only mentioned that ticket: ${esc(x.relation_why ?? '')}.</p>` : ''}<div class="fold">${reveal(`ran-${x.id}`, 'skills, subagents and checks')}${shown(`ran-${x.id}`) ? ranChips(x.ran) : ''}</div>`)}
    ${x.live && x.activity ? card('Activity', `<div style="display:flex;gap:24px;align-items:flex-end;flex-wrap:wrap"><div class="doing ${st === 'idle' ? 'wait' : ''}" style="flex:1;min-width:240px">${st === 'busy' ? '<span class="spin"></span>' : '⏸'}<span>${esc(sessionSays(x))}</span></div>${spark(x.activity.buckets)}</div>`) : ''}
    ${card('Tokens', `<div class="facts" style="margin-bottom:14px"><div class="fact"><b>${esc(tok(x.tokens_new))}</b>new work</div><div class="fact"><b>${esc(tok(x.tokens_by?.cache_read))}</b>context re-read</div><div class="fact"><b>${esc(tok(x.tokens_total))}</b>total recorded</div><div class="fact"><b>${pct(x.tokens_agents, x.tokens_total)} %</b>by subagents</div></div>${splitBar(x.tokens_by)}${x.tokens_by?.source === 'transcript' ? tech('<p class="muted" style="margin:10px 0 0;font-size:12px">Split read from the transcript: this session\'s digest was written before the split existed.</p>') : ''}`)}
    <div class="grid g-2">
      ${card('Subagents', agents, { flush: true, hint: plural(x.agents.length, 'subagent') })}
      <div class="grid">${card('Playbook runs', `<div class="list">${runLinks}</div>`, { flush: true })}${card('Checks and commits', `<div class="facts" style="padding:0 0 10px"><div class="fact"><b>${checks.length - red}</b>green checks</div><div class="fact"><b>${red}</b>red checks</div><div class="fact"><b>${x.commits.length}</b>commits</div><div class="fact"><b>${x.edits}</b>file edits</div></div>${checks.length ? `${shown('checks') ? checkList : ''}${reveal('checks', `${checks.length} check commands`)}` : ''}${x.commits.length || x.pr_titles?.length ? `<div class="list" style="margin-top:10px">${x.commits.map((c) => `<div class="row"><div class="main">${c.subject ? `<div class="title" style="white-space:normal">${esc(c.subject)}</div>` : ''}<div class="meta">${tech(`<span class="mono">${esc(c.sha)}</span>`)}<span>${esc(c.branch ?? '')}</span></div></div><div class="side">${esc(clock(c.ts))}</div></div>`).join('')}${(x.pr_titles ?? []).map((t) => `<div class="row"><div class="main"><div class="title" style="white-space:normal">⇪ PR: ${esc(t)}</div></div></div>`).join('')}</div>` : ''}`)}</div>
    </div>
    <div class="tech">${card('Technical details', `<dl class="kv"><dt>Folder</dt><dd class="mono">${esc(x.cwd ?? '—')}</dd><dt>Models</dt><dd class="mono">${esc(x.models.join(', ') || '—')}</dd><dt>Branches</dt><dd class="mono">${esc(x.branches.join(', ') || '—')}</dd><dt>Subject from</dt><dd>${esc(x.subject_from ?? '—')}</dd><dt>Flags</dt><dd>${esc(x.flags.map((f) => f.replaceAll('_', ' ')).join(', ') || 'none')}</dd><dt>Tool errors</dt><dd>${esc(Object.entries(x.tool_errors ?? {}).map(([k, v]) => `${k} ${v}`).join(', ') || 'none')}</dd><dt>Turns</dt><dd>${x.turns} turns · ${x.tool_calls} tool calls · ${x.compactions} compactions · ${x.interrupts} interrupts · ${x.denials} denials</dd></dl>`)}</div>`;
}

function viewTokens() {
  const s = S.snap;
  const days = lastDays(S.range);
  const ses = s.sessions.filter((x) => days.includes(dayOf(x.started)));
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
  const series = [...order.slice(0, 6).map((p, i) => ({ key: p, name: projName(p), color: COLORS[i] })), ...(order.length > 6 ? [{ key: 'other', name: 'Other', color: 'var(--muted)' }] : [])].filter((sr) => withSplit.some((x) => keyOf(x.project) === sr.key));
  const rows = days.map((d) => { const values = {}; for (const x of withSplit.filter((y) => dayOf(y.started) === d)) values[keyOf(x.project)] = (values[keyOf(x.project)] ?? 0) + x.tokens_new; return { label: d.slice(5), values }; });
  const top = withSplit.slice().sort((a, b) => b.tokens_new - a.tokens_new).slice(0, 10).map((x) => { const row = s.subjects.find((r) => r.project === x.project && r.subject === x.subject); return { label: `${subjectTitle(row ?? x)} · ${sesName(x)}`, value: x.tokens_new, href: href.session(x.id), tip: projName(x.project) }; });
  const byProject = (() => { const m = new Map(); for (const x of withSplit) m.set(projName(x.project), (m.get(projName(x.project)) ?? 0) + x.tokens_new); return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value })); })();
  const byKind = (() => { const m = new Map(); for (const x of withSplit) { const row = s.subjects.find((r) => r.project === x.project && r.subject === x.subject); const k = (KIND[row?.kind ?? 'adhoc'] ?? KIND.adhoc)[0]; m.set(k, (m.get(k) ?? 0) + x.tokens_new); } return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value })); })();
  const agents = ses.flatMap((x) => x.agents.filter((a) => a.tokens).map((a) => ({ ...a, session: x }))).sort((a, b) => b.tokens - a.tokens).slice(0, 8);
  const chip = (n, l) => `<button class="chip${S.range === n ? ' on' : ''}" data-range="${n}">${l}</button>`;
  return `
    <div class="page-head"><div><h1>Tokens</h1><div class="sub">Real numbers from the API's usage on every message, counted once per message. New work (input, output, context written to cache) is shown apart from the context re-read from cache on each turn.</div></div><div class="actions filters">${chip(1, 'Today')}${chip(7, '7 days')}${chip(14, '14 days')}</div></div>
    <div class="grid g-kpi">${kpi('New work', tok(fresh), `${tok(out)} of it written by the model`)}${kpi('Context re-read', tok(reads), `${pct(reads, fresh + reads)} % of all tokens`)}${kpi('By subagents', `${pct(agentsT, total)} %`, `${tok(agentsT)} of ${tok(total)} recorded`)}${kpi('New work per active hour', tok(active ? (fresh * 60) / active : 0), `${dur(active)} of agent time`)}</div>
    ${card('What each kind of token means', `<div class="tokgrid" style="margin-top:0">${TOKEN_KINDS.map(([, l, c, help]) => `<div><div class="tk-h"><i style="background:${c}"></i><b>${esc(l)}</b></div><div class="tk-d">${esc(help)}</div></div>`).join('')}</div><p class="say muted" style="margin:12px 0 0">New work = output + context written to cache + new input. The numbers are the API's own usage, counted once per message.</p>`)}
    ${withSplit.length < ses.length ? `<div class="notice">${ses.length - withSplit.length} of ${ses.length} sessions in this range have no split (their transcript is gone and the digest predates gap G1); they count only in "recorded".</div>` : ''}
    ${card('New work per day, by project', stackedBars(rows, series))}
    <div class="grid g-2">${card('Biggest sessions by new work', hbars(top), { flush: true })}<div class="grid">${card('By project', hbars(byProject), { flush: true })}${card('By kind of work', hbars(byKind), { flush: true })}</div></div>
    ${card('Biggest subagents', agents.length ? `<div class="table-wrap"><table><thead><tr><th>Subagent</th><th>Session</th><th class="num">Tokens (all kinds)</th></tr></thead><tbody>${agents.map((a) => `<tr><td><b>${esc(a.type)}</b><div class="sub">${esc(a.desc ?? '')}</div></td><td>${link(href.session(a.session.id), sesName(a.session))}</td><td class="num">${esc(tok(a.tokens))}</td></tr>`).join('')}</tbody></table></div>` : empty('No subagent tokens in range.'), { flush: true, hint: 'subagent totals include their cache re-reads' })}`;
}

// --- analytics (slice 6, PRD §6.8): cost, efficiency and why, per session and per task -------------------------------

const ANA_DRIVERS = table({
  agents: 'Subagents took most of the tokens: each one builds its own context.',
  context: 'The context grew large or was compacted: every turn re-reads all of it, and a compaction writes it again.',
  long: 'Many turns: each turn re-reads the whole conversation from the cache.',
  rework: 'Several red checks (tests, lint, build) before going green.',
  friction: 'Many tool errors for the calls made, denied permissions, or you stopped it.',
  chatty: 'Many of your messages in one session: steering instead of a clear brief.',
  no_result: 'A lot of new work with no commit, no file edit and no run.',
  sessions: 'The task was spread over many sessions: each one rebuilds its context.',
  retries: 'The task ran its playbook more than once.',
  reviews: 'Several review rounds.',
  wait: 'The task waited long for your answer.',
});
const OUTCOME = table({ done: ['ok', '✓', 'done'], delivered: ['ok', '✓', 'committed'], partial: ['partial', '◐', 'partly done'], abandoned: ['', '✕', 'abandoned'], open: ['busy', '▶', 'in progress'], no_result: ['bad', '∅', 'no result'] });
const outcomePill = (t) => { const [c, i, l] = OUTCOME[t.outcome] ?? ['', '?', t.outcome]; return `<span class="pill ${c}" title="${esc(t.outcome_from === 'run' ? 'from its playbook run' : 'probable, from its sessions: no playbook run')}"><span class="i" aria-hidden="true">${i}</span>${esc(l)}${t.outcome_from === 'run' ? '' : ' ≈'}</span>`; };
const groupName = (g) => (KIND[g] ? KIND[g][0] : g === 'unfiled' ? 'Unfiled' : pbName(g));
const ratioTag = (r) => (r.ratio == null ? '' : `<span class="ana-ratio${r.outlier ? ' out' : ''}" title="${esc(r.outlier ? 'above the p90 of its group' : 'against the median of its group')}">×${r.ratio >= 10 ? Math.round(r.ratio) : r.ratio.toFixed(1)}</span>`);
const driverChips = (ds) => (ds.length ? `<div class="rchips">${ds.map((d) => `<span class="rc warn" ${tipAttr([d.label, d.evidence, ANA_DRIVERS[d.id]])}>${esc(d.label)}</span>`).join('')}</div>` : '<span class="muted">—</span>');
/** "▲ 12 % vs the previous 7 days", neutral: more tokens is not always worse. */
function trend(cur, prev, days) {
  if (cur == null || prev == null || !prev) return 'no earlier period to compare';
  const d = Math.round((100 * (cur - prev)) / prev);
  return `${d > 0 ? '▲' : d < 0 ? '▼' : '='} ${Math.abs(d)} % vs the previous ${days === 1 ? 'day' : `${days} days`}`;
}

async function analytics(days) {
  const key = `${S.version}:${days}`;
  if (S.ana?.key === key) return S.ana.data;
  const r = await fetch(`/api/analytics?days=${days}`, { cache: 'no-store' });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error ?? `analytics failed (${r.status})`);
  S.ana = { key, data };
  return data;
}

async function viewAnalytics(tab = '') {
  const days = S.anaDays;
  const a = await analytics(days);
  const c = a.kpis.current, p = a.kpis.previous;
  const tabs = [['', 'Overview'], ['sessions', 'Sessions'], ['tasks', 'Tasks']];
  const range = [1, 7, 14, 30].map((n) => `<button class="chip${days === n ? ' on' : ''}" data-adays="${n}">${n === 1 ? 'Today' : `${n} days`}</button>`).join('');
  const cov = a.coverage;
  const notes = [cov.eval && `${plural(cov.eval, 'eval session')} left out`, cov.live && `${cov.live} still open (in totals, not in medians)`, cov.no_split && `${cov.no_split} without a token split (their transcript is gone and the digest predates G1: in "recorded" only)`, cov.adhoc && `${cov.adhoc} ad hoc (no task: in sessions, not in tasks)`].filter(Boolean);
  const head = `
    <div class="page-head"><div><h1>Analytics</h1><div class="sub">How much the work costs in tokens and time, how efficient it was, and why. Medians, because a few sessions weigh as much as all the others. Every reason shows the number behind it.</div></div><div class="actions filters">${range}</div></div>
    <nav class="ana-tabs" aria-label="Analytics views">${tabs.map(([k, l]) => `<a href="#/analytics${k ? `/${k}` : ''}" class="${tab === k ? 'on' : ''}" ${tab === k ? 'aria-current="page"' : ''}>${esc(l)}</a>`).join('')}</nav>
    ${notes.length ? `<div class="notice">Of ${plural(cov.sessions, 'session')} in this range: ${esc(notes.join('; '))}.</div>` : ''}`;
  if (tab === 'sessions') return head + anaSessions(a);
  if (tab === 'tasks') return head + anaTasks(a);
  const m = (st) => st?.median;
  const k3 = (label, value, foot) => kpi(label, value, foot);
  const kpis = `
    <div class="grid g-kpi">
      ${k3('New tokens per session', tok(m(c.tokens_new)), `median of ${c.tokens_new.n}${c.tokens_new.p90 != null ? ` · p90 ${tok(c.tokens_new.p90)}` : ''} · ${trend(m(c.tokens_new), m(p.tokens_new), days)}`)}
      ${k3('New tokens per finished task', tok(m(c.tokens_per_task)), `median of ${plural(c.tokens_per_task.n, 'task')} done or committed · ${trend(m(c.tokens_per_task), m(p.tokens_per_task), days)}`)}
      ${k3('Active time per session', dur(m(c.active_min)), `median · ${dur(c.active_total)} in all · ${trend(m(c.active_min), m(p.active_min), days)}`)}
      ${k3('Lead time per finished task', dur(m(c.lead_min) == null ? null : Math.round(m(c.lead_min))), 'median, first session to closing')}
    </div>
    <div class="grid g-kpi">
      ${k3('New tokens per active hour', tok(c.per_hour), trend(c.per_hour, p.per_hour, days))}
      ${k3('New tokens per commit', tok(c.tokens_per_commit), trend(c.tokens_per_commit, p.tokens_per_commit, days))}
      ${k3('New tokens per message of yours', tok(c.tokens_per_owner_turn), 'higher: the agent went further on each instruction')}
      ${k3('Context re-read', c.reread_share == null ? '—' : `${Math.round(100 * c.reread_share)} %`, 'of all tokens: the conversation re-sent each turn')}
    </div>
    <div class="grid g-kpi">
      ${k3('By subagents', c.agent_share == null ? '—' : `${Math.round(100 * c.agent_share)} %`, `of ${tok(c.tokens_total)} tokens recorded`)}
      ${k3('Sessions with rework', c.rework_rate == null ? '—' : `${Math.round(100 * c.rework_rate)} %`, `${a.limits.reworkRed}+ red checks · before: ${p.rework_rate == null ? '—' : `${Math.round(100 * p.rework_rate)} %`}`)}
      ${k3('Sessions with friction', c.friction_rate == null ? '—' : `${Math.round(100 * c.friction_rate)} %`, 'tool errors, denials or interrupts')}
      ${k3('Outliers', String(c.outliers), `sessions above the p90 of their kind of work · ${c.compaction_rate == null ? '' : `${Math.round(100 * c.compaction_rate)} % compacted`}`)}
    </div>`;
  const daily = card('New tokens per day', stackedBars(a.daily.map((d) => ({ label: d.day.slice(5), values: { fresh: d.tokens_new } })), [{ key: 'fresh', name: 'new tokens', color: 'var(--s1)' }]), { hint: `${plural(c.sessions, 'session')} · ${plural(c.tasks, 'task')} · ${c.tasks_finished} finished` });
  // Why: how often each reason appears, and the new tokens of the sessions that carry it.
  const why = new Map();
  for (const s of a.sessions) for (const d of s.drivers) { const w = why.get(d.id) ?? { id: d.id, label: d.label, n: 0, tokens: 0 }; w.n++; w.tokens += s.tokens_new ?? 0; why.set(d.id, w); }
  const whyRows = [...why.values()].sort((x, y) => y.tokens - x.tokens);
  const whyCard = card('Why sessions cost more', whyRows.length ? `<div class="table-wrap"><table class="ana-table"><thead><tr><th>Reason</th><th class="num">Sessions</th><th class="num">Their new tokens</th><th class="ana-help">What it means</th></tr></thead><tbody>${whyRows.map((w) => `<tr><td><b ${tipAttr([w.label, ANA_DRIVERS[w.id]])}>${esc(w.label)}</b></td><td class="num">${w.n} <span class="muted">(${pct(w.n, a.sessions.length)} %)</span></td><td class="num">${esc(tok(w.tokens))}</td><td class="sub ana-help">${esc(ANA_DRIVERS[w.id] ?? '')}</td></tr>`).join('')}</tbody></table></div><p class="say muted" style="margin:10px 16px">A session can carry several reasons. They are probable explanations from its own record (thresholds in tools/cockpit/analytics.mjs); the Sessions tab shows the numbers per session.</p>` : empty('No session in this range carries a reason.'), { flush: true });
  const dims = [['group', 'Kind of work'], ['project', 'Project'], ['model', 'Model']];
  const dim = dims.some(([k]) => k === S.anaBy) ? S.anaBy : 'group';
  const label = (k) => (dim === 'group' ? groupName(k) : dim === 'project' ? projName(k) : k);
  const by = a.by[dim];
  const byCard = card('Compare', `<div class="table-wrap"><table class="ana-table"><thead><tr><th>${esc(dims.find(([k]) => k === dim)[1])}</th><th class="num">Sessions</th><th class="num">New tokens</th><th class="num">Median per session</th><th class="num">Active time</th><th class="num">Per active hour</th></tr></thead><tbody>${by.map((r) => `<tr><td>${esc(label(r.key))}</td><td class="num">${r.n}</td><td class="num">${esc(tok(r.tokens_new))}</td><td class="num">${esc(tok(r.median))}</td><td class="num">${esc(dur(r.active_min))}</td><td class="num">${esc(tok(r.per_hour))}</td></tr>`).join('')}</tbody></table></div>${dim === 'model' ? '<p class="say muted" style="margin:10px 16px">Tokens of different models do not cost the same: compare within a model.</p>' : ''}`, { flush: true, right: dims.map(([k, l]) => `<button class="chip${dim === k ? ' on' : ''}" data-aby="${k}">${esc(l)}</button>`).join('') });
  return `${head}${kpis}${daily}${whyCard}${byCard}`;
}

function anaSessions(a) {
  const list = a.sessions.filter((s) => (!S.anaOutliers || s.outlier) && (!S.anaReasons || s.drivers.length));
  const { items, pager } = pageOf('ana-sessions', list, 15);
  const filters = `<button class="chip${S.anaOutliers ? ' on' : ''}" data-toggle="anaOutliers">Outliers only</button><button class="chip${S.anaReasons ? ' on' : ''}" data-toggle="anaReasons">With a reason</button>`;
  const groups = Object.entries(a.groups.sessions).map(([g, st]) => `${groupName(g)}: median ${tok(st.median)}${st.p90 != null ? `, p90 ${tok(st.p90)}` : ''} (${st.n})`).join(' · ');
  const rows = items.map((s) => {
    const subj = S.snap.subjects.find((r) => r.project === s.project && r.subject === s.subject);
    return `<tr>
      <td>${link(href.session(s.id), cut(sesName(s), 70))}${s.live ? ' <span class="badge live">open</span>' : ''}<div class="sub">${esc(projName(s.project))} · ${esc(groupName(s.group))}${subj ? ` · ${link(href.ticket(s.project, s.subject), cut(subjectTitle(subj), 50))}` : ''} · ${esc(clock(s.started))}</div></td>
      <td class="num">${esc(tok(s.tokens_new))} ${ratioTag(s)}</td>
      <td class="num">${esc(tok(s.reread))}</td>
      <td class="num">${esc(dur(s.active_min))}</td>
      <td class="num">${s.turns}</td><td class="num">${s.owner_turns}</td><td class="num">${s.commits}</td>
      <td>${driverChips(s.drivers)}</td></tr>`;
  }).join('');
  return card('Sessions by new tokens', list.length ? `<div class="table-wrap"><table class="ana-table"><thead><tr><th>Session</th><th class="num">New tokens</th><th class="num">Re-read</th><th class="num">Active</th><th class="num">Turns</th><th class="num">Your msgs</th><th class="num">Commits</th><th>Why</th></tr></thead><tbody>${rows}</tbody></table></div>${pager}<p class="say muted" style="margin:10px 16px">×N: new tokens against the median of the same kind of work (${esc(groups || 'no group yet')}); red when above that group's p90 (only with ${a.limits.minPeers}+ sessions).</p>` : empty('No session matches.'), { flush: true, right: filters });
}

const ANA_SORT = { tokens: ['New tokens', (t) => t.tokens_new ?? -1], ratio: ['Against its kind', (t) => t.ratio ?? -1], active: ['Active time', (t) => t.active_min], lead: ['Lead time', (t) => t.lead_min ?? -1], sessions: ['Sessions', (t) => t.sessions] };
function anaTasks(a) {
  const want = S.anaOutcome;
  const list = a.tasks.filter((t) => want === 'all' || (want === 'finished' ? ['done', 'delivered'].includes(t.outcome) : want === 'open' ? t.outcome === 'open' : !['done', 'delivered', 'open'].includes(t.outcome)));
  const sort = ANA_SORT[S.anaSort] ? S.anaSort : 'tokens';
  list.sort((x, y) => ANA_SORT[sort][1](y) - ANA_SORT[sort][1](x));
  const { items, pager } = pageOf('ana-tasks', list, 15);
  const rows = items.map((t) => `<tr>
      <td>${link(href.ticket(t.project, t.subject), cut(t.title ?? t.subject, 70))}<div class="sub">${esc(projName(t.project))} · ${kindChip(t.kind)}${t.playbook ? ` · ${esc(pbName(t.playbook))}` : ''}${t.title ? ` · <span class="mono">${esc(t.subject)}</span>` : ''}</div></td>
      <td>${outcomePill(t)}</td>
      <td class="num">${t.sessions}${t.links.weak ? ` <span class="muted" title="${esc(`${t.links.weak} filed by branch name or only mentioning the task: may belong elsewhere`)}">(${t.links.weak} weak)</span>` : ''}</td>
      <td class="num">${t.split ? esc(tok(t.tokens_new)) : `<span class="muted" title="some session has no token split">${esc(tok(t.tokens_total))} all</span>`} ${ratioTag(t)}</td>
      <td class="num">${esc(dur(t.active_min))}</td>
      <td class="num">${esc(dur(t.lead_min))}</td>
      <td class="num">${t.wait_min ? esc(dur(t.wait_min)) : '—'}</td>
      <td class="num">${t.owner_turns}</td><td class="num">${t.commits}</td>
      <td>${driverChips(t.drivers)}</td></tr>`).join('');
  const sortChips = Object.entries(ANA_SORT).map(([k, [l]]) => `<button class="chip${sort === k ? ' on' : ''}" data-asort="${k}">${esc(l)}</button>`).join('');
  const outChips = [['all', 'All'], ['finished', 'Finished'], ['open', 'In progress'], ['other', 'No result, partial, abandoned']].map(([k, l]) => `<button class="chip${want === k ? ' on' : ''}" data-aoutcome="${k}">${esc(l)}</button>`).join('');
  const groups = Object.entries(a.groups.tasks).map(([g, st]) => `${groupName(g)}: median ${tok(st.median)} (${st.n})`).join(' · ');
  return `<div class="filters ana-filters"><span class="muted">Show</span>${outChips}<span class="muted">Sort by</span>${sortChips}</div>
    ${card('Tasks', list.length ? `<div class="table-wrap"><table class="ana-table"><thead><tr><th>Task</th><th>Outcome</th><th class="num">Sessions</th><th class="num">New tokens</th><th class="num">Active</th><th class="num">Lead time</th><th class="num">Waited for you</th><th class="num">Your msgs</th><th class="num">Commits</th><th>Why</th></tr></thead><tbody>${rows}</tbody></table></div>${pager}
      <p class="say muted" style="margin:10px 16px">Every task with a session in this range, counted over its whole life. Ad hoc days are not tasks. Outcome from the playbook run when there is one; ≈ marks a probable outcome read from the sessions (a commit or PR = committed). ×N compares finished tasks with the median of the same kind (${esc(groups || 'none finished yet')}).</p>` : empty('No task matches.'), { flush: true, hint: `${plural(list.length, 'task')}` })}`;
}

// --- render and events ---------------------------------------------------------------------------------------------

let renderSeq = 0;
async function render() {
  if (!S.snap) return;
  S.pending = false;
  const seq = ++renderSeq;
  document.body.classList.toggle('calm', !S.details);
  $('#details').setAttribute('aria-pressed', String(S.details));
  rail();
  const parts = (location.hash || '#/').slice(2).split('/').map(decodeURIComponent);
  let html;
  try {
    if (parts[0] === 'p' && parts[1]) html = viewProject(parts[1]);
    else if (parts[0] === 't' && parts[1]) html = await viewTicket(parts[1], parts.slice(2).join('/'));
    else if (parts[0] === 'r' && parts[1]) { const [p, sub] = parts.slice(1).join('/').split('/'); html = await viewTicket(p, sub, parts.slice(1).join('/')); }
    else if (parts[0] === 's' && parts[1]) html = await viewSession(parts[1]);
    else if (parts[0] === 'work') html = viewWork();
    else if (parts[0] === 'tokens') html = viewTokens();
    else if (parts[0] === 'analytics') html = await viewAnalytics(parts[1] ?? '');
    else if (parts[0] === 'alerts') html = viewAlerts();
    else html = viewNow();
  } catch (e) { html = `<div class="notice">This view failed to render: ${esc(e.message)}</div>`; }
  if (seq !== renderSeq) return;
  if (S.snap.error) html = `<div class="notice" role="status">Showing the last good snapshot (${esc(ago(S.snap.generated))}): ${esc(S.snap.error)}</div>${html}`;
  const y = window.scrollY;
  $('#main').innerHTML = html;
  window.scrollTo(0, y);
  $('#tip').hidden = true;
}

window.addEventListener('hashchange', () => { S.pickRun = null; S.show.clear(); S.page = {}; $('#rail').classList.remove('open'); render().then(() => { window.scrollTo(0, 0); $('#main').focus({ preventScroll: true }); }); });
document.addEventListener('focusout', (e) => { if (S.pending && $('#main').contains(e.target)) setTimeout(() => { if (!/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName ?? '')) render(); }, 0); });
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-sev],[data-range],[data-run],[data-file],[data-copy],[data-show],[data-group],[data-toggle],[data-open-session],[data-page],[data-adays],[data-aby],[data-asort],[data-aoutcome],#seen');
  if (t?.dataset.page) { if (t.disabled) return; const i = t.dataset.page.lastIndexOf('|'); S.page[t.dataset.page.slice(0, i)] = Number(t.dataset.page.slice(i + 1)); render(); return; }
  if (!t) return;
  if (t.dataset.openSession) { openInVsCode(t); return; }
  if (t.id === 'seen') { store.set('cockpit.lastSeen', String(Date.now())); render(); return; }
  if (t.dataset.adays) { S.anaDays = Number(t.dataset.adays); S.page = {}; }
  else if (t.dataset.aby) S.anaBy = t.dataset.aby;
  else if (t.dataset.asort) { S.anaSort = t.dataset.asort; S.page['ana-tasks'] = 0; }
  else if (t.dataset.aoutcome) { S.anaOutcome = t.dataset.aoutcome; S.page['ana-tasks'] = 0; }
  else if (t.dataset.sev) S.sev = t.dataset.sev;
  else if (t.dataset.range) S.range = Number(t.dataset.range);
  else if (t.dataset.run) { location.hash = href.run(t.dataset.run); return; }
  else if (t.dataset.show) { if (S.show.has(t.dataset.show)) S.show.delete(t.dataset.show); else S.show.add(t.dataset.show); }
  else if (t.dataset.group) { S.group = t.dataset.group; store.set('cockpit.group', S.group); }
  else if (t.dataset.toggle) S[t.dataset.toggle] = !S[t.dataset.toggle];
  else if (t.dataset.copy) { navigator.clipboard?.writeText(t.dataset.copy).then(() => { t.textContent = 'Copied'; }, () => { t.textContent = t.dataset.copy; }); return; }
  else if (t.dataset.file) { e.preventDefault(); openFile(t.dataset.runid, t.dataset.file); return; }
  render();
});
document.addEventListener('change', (e) => { if (e.target.id === 'f-project') { S.project = e.target.value; render(); } });
document.addEventListener('input', (e) => { if (e.target.id === 'f-q') S.q = e.target.value; });
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'f-q') { e.preventDefault(); S.q = e.target.value; e.target.blur(); render(); } if (e.key === 'Escape') closeDrawer(); });
$('#details').addEventListener('click', () => { S.details = !S.details; store.set('cockpit.details', S.details ? '1' : '0'); render(); });

async function openFile(runId, rel) {
  $('#drawer-title').textContent = rel;
  $('#drawer-body').textContent = 'Loading…';
  $('#drawer').hidden = false;
  const r = await fetch(`/api/file?run=${encodeURIComponent(runId)}&path=${encodeURIComponent(rel)}`, { cache: 'no-store' });
  $('#drawer-body').textContent = await r.text(); // plain text, never HTML (CKP-NFR-05)
}
function closeDrawer() { $('#drawer').hidden = true; if (S.pending) render(); }
$('#drawer-close').addEventListener('click', closeDrawer);

const tip = $('#tip');
const showTip = (el, x, y) => { const [first, ...rest] = el.dataset.tip.split('\n'); tip.replaceChildren(); const b = document.createElement('strong'); b.textContent = first; tip.append(b); if (rest.length) tip.append(document.createTextNode(`\n${rest.join('\n')}`)); tip.hidden = false; const r = tip.getBoundingClientRect(); tip.style.left = `${Math.max(8, Math.min(window.innerWidth - r.width - 8, x + 14))}px`; tip.style.top = `${Math.max(8, y - r.height - 10)}px`; };
document.addEventListener('pointermove', (e) => { const el = e.target.closest?.('[data-tip]'); if (el) showTip(el, e.clientX, e.clientY); else tip.hidden = true; });
document.addEventListener('focusin', (e) => { const el = e.target.closest?.('[data-tip]'); if (el) { const r = el.getBoundingClientRect(); showTip(el, r.left + r.width / 2, r.top); } });

$('#search').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = $('#q').value.trim().toLowerCase();
  if (!q || !S.snap) return;
  const subj = S.snap.subjects.find((x) => (x.title ?? '').toLowerCase() === q || x.subject.toLowerCase() === q || `${x.project}/${x.subject}`.toLowerCase() === q);
  const ses = S.snap.sessions.find((x) => (x.name ?? '').toLowerCase() === q || x.id.startsWith(q));
  const part = S.snap.subjects.find((x) => subjectTitle(x).toLowerCase().includes(q) || x.subject.toLowerCase().includes(q));
  if (subj) location.hash = href.ticket(subj.project, subj.subject);
  else if (ses) location.hash = href.session(ses.id);
  else if (part) location.hash = href.ticket(part.project, part.subject);
  $('#q').value = '';
});
$('#menu').addEventListener('click', () => $('#rail').classList.toggle('open'));
$('#theme').addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = dark ? 'light' : 'dark';
  store.set('cockpit.theme', document.documentElement.dataset.theme);
});
const savedTheme = store.get('cockpit.theme', '');
if (savedTheme) document.documentElement.dataset.theme = savedTheme;

load().then(connect);

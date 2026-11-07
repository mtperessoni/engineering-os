// Orchestrator cockpit page (plan 010). Plain ES module, no dependencies. Every value from the snapshot is escaped
// before it reaches innerHTML; tooltips read data-* attributes and write them with textContent.
// Calm by default: technical detail (IDs, flags, commands, files, minor alerts, ad hoc work) shows on request only.
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage blocked: per-viewer convenience only */ } },
};
const S = {
  snap: null, version: null, runs: new Map(), sessions: new Map(), pending: false, connected: false, loadedAt: 0,
  details: store.get('cockpit.details', '0') === '1', range: 14, sev: 'top', pickRun: null,
  group: store.get('cockpit.group', 'status'), project: 'all', q: '', adhoc: false, older: false,
  show: new Set(),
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
const projName = (id) => (id === '_unregistered' ? 'No project' : id === '_ambiguous' ? 'Ambiguous project' : id);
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
const sessionAsks = (s, n = 200) => (s.asking?.length ? `It asks: ${cut(s.asking.join(' · '), n)}` : s.last_text ? `It said: ${cut(s.last_text, n)}` : '');
// Lookup tables keyed by store values have no prototype, so a value like "constructor" finds nothing.
const table = (o) => Object.assign(Object.create(null), o);
const KIND = table({ ticket: ['Ticket', '◆'], plan: ['Plan', '▣'], pr: ['Pull request', '⇄'], branch: ['Branch work', '⑂'], adhoc: ['Ad hoc', '◌'] });
const kindChip = (k) => { const [l, i] = KIND[k] ?? KIND.ticket; return `<span class="kind"><i aria-hidden="true">${i}</i>${esc(l)}</span>`; };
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
  if (r.status === 'active') return `In progress${phase ? `: ${phase}` : ''}, next step ${r.next ?? '—'}`;
  if (r.status === 'blocked') return `Blocked at ${r.next ?? '—'}`;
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

const sessionsOf = (row) => S.snap.sessions.filter((x) => x.project === row.project && x.subject === row.subject);
const runsOf = (row) => row.runs.map((id) => S.snap.runs.find((r) => r.id === id)).filter(Boolean);
/** Board column of a subject: working, needs, active, quiet, older. */
function laneOfRow(row) {
  const ss = sessionsOf(row);
  if (ss.some((x) => x.status === 'busy')) return 'working';
  const run = runsOf(row).at(-1);
  if (run?.waiting || ss.some((x) => sessionState(x) === 'idle')) return 'needs';
  if (run?.status === 'active' || run?.status === 'blocked') return 'active';
  const m = minsSince(row.last);
  return m < 1440 ? 'active' : m < 7 * 1440 ? 'quiet' : 'older';
}
function rowSays(row) {
  const ss = sessionsOf(row);
  const busy = ss.find((x) => x.status === 'busy');
  if (busy) return `${sesName(busy)}: ${sessionSays(busy).replace(/^Working: /, '')}`;
  const run = runsOf(row).at(-1);
  if (run && !run.legacy && !['done', 'partial', 'abandoned'].includes(run.status)) return `${pbName(run.playbook)} · ${runSays(run)}`;
  const idle = ss.find((x) => sessionState(x) === 'idle');
  if (idle) return `${sesName(idle)} waits for your reply (${dur(minsSince(idle.status_since))})`;
  const note = row.notes.at(-1);
  if (note) return `Last outcome: ${STATUS[note.result]?.[2] ?? note.result}${note.left ? `; left: ${note.left}` : ''}`;
  if (run) return `${pbName(run.playbook)} · ${runSays(run)}`;
  return `Last activity ${ago(row.last)}`;
}
const visibleRows = () => S.snap.subjects.filter((r) => (S.adhoc || S.details || r.kind !== 'adhoc'));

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
function splitBar(by) {
  if (!by) return '<div class="say muted">The split of these tokens is not recorded for this session (gap G1).</div>';
  const parts = [['in', 'new input', 'var(--s1)'], ['cache_write', 'context written to cache', 'var(--s3)'], ['out', 'output', 'var(--s2)'], ['cache_read', 'context re-read from cache', 'var(--axis)']];
  const total = parts.reduce((n, [k]) => n + (by[k] || 0), 0) || 1;
  return `<div class="split" role="img" aria-label="Token split">${parts.map(([k, l, c]) => (by[k] ? `<span style="width:${(100 * by[k]) / total}%;background:${c}" ${tipAttr([`${tok(by[k])} ${l}`, `${pct(by[k], total)} % of all`])}></span>` : '')).join('')}</div><div class="legend" style="padding:8px 0 0">${parts.map(([k, l, c]) => `<span><i style="background:${c}"></i>${esc(l)} <b>${esc(tok(by[k]))}</b></span>`).join('')}</div>`;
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

/** Detailed timeline: phase lanes with ledger marks, sessions on the same time axis (CKP-TKT-02, 03). */
function timeline(run, sessions) {
  const lanes = run && !run.legacy ? run.timeline.lanes : [];
  const marks = run && !run.legacy ? run.timeline.marks : [];
  const times = [...marks.map((m) => ms(m.ts)), ...sessions.flatMap((s) => [ms(s.started), ms(s.live ? Date.now() : s.ended ?? s.last)])];
  if (run && !run.legacy) times.push(ms(run.started), ms(['done', 'partial', 'abandoned'].includes(run.status) ? run.updated : Date.now()));
  const ok = times.filter(Number.isFinite);
  if (!ok.length) return empty('No timed events yet.');
  let t0 = Math.min(...ok), t1 = Math.max(...ok);
  if (t1 - t0 < 60000) t1 = t0 + 60000;
  const padT = (t1 - t0) * 0.02; t0 -= padT; t1 += padT;
  const W = 1000, L = 170, R = 14, rowH = 30, top = 8;
  const x = (t) => L + ((W - L - R) * (ms(t) - t0)) / (t1 - t0);
  const rows = lanes.length + (lanes.length && sessions.length ? 1 : 0) + sessions.length;
  const H = top + rows * rowH + 30;
  let svg = '';
  const laneY = new Map(lanes.map((l, i) => [l.key, top + i * rowH + rowH / 2]));
  lanes.forEach((l, i) => { const yy = top + i * rowH + rowH / 2; svg += `<line class="grid-line" x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}"/><text class="lane" x="${L - 10}" y="${yy + 4}" text-anchor="end">${esc(l.title.slice(0, 24))}</text>`; });
  const shape = (m, cx, cy) => {
    const tip = tipAttr([`${m.label}${m.result ? ` · ${m.result}` : ''}`, m.detail ? String(m.detail).slice(0, 220) : '', clock(m.ts)]);
    if (m.kind === 'gate') { const c = m.result === 'pass' ? 'var(--good)' : m.result === 'fail' ? 'var(--critical)' : 'var(--warning)'; return `<path d="M${cx},${cy - 8}L${cx + 8},${cy}L${cx},${cy + 8}L${cx - 8},${cy}Z" fill="${c}" stroke="var(--surface)" stroke-width="2" ${tip}/>`; }
    if (m.kind === 'answer') return `<path d="M${cx},${cy - 7}L${cx + 7},${cy + 6}L${cx - 7},${cy + 6}Z" fill="var(--s5)" stroke="var(--surface)" stroke-width="2" ${tip}/>`;
    if (m.kind === 'side_effect') return `<rect x="${cx - 6}" y="${cy - 6}" width="12" height="12" rx="2" fill="var(--s2)" stroke="var(--surface)" stroke-width="2" ${tip}/>`;
    if (m.kind === 'review') return `<circle cx="${cx}" cy="${cy}" r="7" fill="var(--surface)" stroke="var(--s4)" stroke-width="3" ${tip}/>`;
    if (m.kind === 'process') return `<circle cx="${cx}" cy="${cy}" r="5" fill="var(--surface)" stroke="var(--muted)" stroke-width="2" ${tip}/>`;
    return `<circle cx="${cx}" cy="${cy}" r="5" fill="var(--s1)" stroke="var(--surface)" stroke-width="2" ${tip}/>`;
  };
  for (const m of marks) if (Number.isFinite(ms(m.ts)) && laneY.has(m.lane)) svg += shape(m, x(m.ts), laneY.get(m.lane));
  let row = lanes.length + (lanes.length && sessions.length ? 1 : 0);
  if (lanes.length && sessions.length) { const yy = top + lanes.length * rowH + rowH / 2; svg += `<text x="${L - 10}" y="${yy + 4}" text-anchor="end">sessions</text><line class="base" x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}"/>`; }
  for (const s of sessions) {
    const yy = top + row * rowH + rowH / 2;
    const a = ms(s.started), b = s.live ? Date.now() : ms(s.ended ?? s.last);
    const lk = s.linkKind ?? 'subject';
    svg += `<text class="lane" x="${L - 10}" y="${yy + 4}" text-anchor="end">${esc(sesName(s).slice(0, 22))}</text>`;
    if (Number.isFinite(a) && Number.isFinite(b)) {
      const tip = tipAttr([`${sesName(s)} · ${lk === 'subject' ? 'same subject' : lk}`, `${clock(s.started)} → ${s.live ? 'live' : clock(s.ended ?? s.last)}`, `${tok(s.tokens_new ?? s.tokens_total)} ${s.tokens_new != null ? 'new' : ''} tokens · ${s.active_min} active min · ${s.agents.length} agents`]);
      const fill = lk === 'confirmed' ? 'var(--s1)' : lk === 'probable' ? 'var(--accent-wash)' : 'var(--surface-3)';
      const stroke = lk === 'probable' ? 'stroke="var(--s1)" stroke-dasharray="4 3" stroke-width="1.5"' : '';
      svg += `<a href="${esc(href.session(s.id))}"><rect x="${x(a)}" y="${yy - 7}" width="${Math.max(4, x(b) - x(a))}" height="10" rx="4" fill="${fill}" ${stroke} ${tip}/></a>`;
      for (const ag of s.agents) {
        const aa = ms(ag.started), ab = ms(ag.ended ?? (s.live ? Date.now() : NaN));
        if (!Number.isFinite(aa) || !Number.isFinite(ab)) continue;
        svg += `<rect x="${x(aa)}" y="${yy + 5}" width="${Math.max(3, x(ab) - x(aa))}" height="4" rx="2" fill="var(--s2)" ${tipAttr([`${ag.type}: ${ag.desc ?? ''}`, `${ag.result} · ${tok(ag.tokens)} tokens · ${ag.active_min ?? '?'} min`])}/>`;
      }
    }
    row++;
  }
  const span = t1 - t0;
  for (let i = 0; i <= 5; i++) {
    const d = new Date(t0 + (span * i) / 5);
    const label = span < 20 * 3600000 ? d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : span < 8 * 86400000 ? d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit' }) : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    svg += `<text x="${x(d.getTime())}" y="${H - 8}" text-anchor="middle">${esc(label)}</text>`;
  }
  if (run && !['done', 'partial', 'abandoned', 'legacy'].includes(run.status)) svg += `<line x1="${x(Date.now())}" x2="${x(Date.now())}" y1="${top}" y2="${H - 22}" stroke="var(--accent)" stroke-dasharray="3 3"/>`;
  const legend = `<div class="legend"><span><i style="background:var(--s1);border-radius:50%"></i>step</span><span><i style="background:var(--good);transform:rotate(45deg)"></i>gate passed</span><span><i style="background:var(--warning);transform:rotate(45deg)"></i>gate waiting</span><span><i style="background:var(--critical);transform:rotate(45deg)"></i>gate failed</span><span><i style="background:var(--s5)"></i>your answer</span><span><i style="background:var(--s2)"></i>commit, push, PR</span><span><i style="border:2px solid var(--s4);background:transparent;border-radius:50%"></i>review</span><span><i class="line" style="background:var(--s2)"></i>subagent</span><span><i style="background:var(--s1)"></i>session (confirmed)</span><span><i style="background:var(--accent-wash);outline:1px dashed var(--s1)"></i>session (probable)</span></div>`;
  return `${legend}<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Timeline of phases, gates and sessions">${svg}</svg>`;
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
  const run = runsOf(row).at(-1);
  return `<article class="wcard ${lane === 'needs' ? 'needs' : lane === 'working' ? 'working' : ''}">
    <div style="display:flex;gap:8px;align-items:center">${kindChip(row.kind)}${run?.playbook ? `<span class="kind">· ${esc(pbName(run.playbook))}</span>` : ''}<span style="margin-left:auto" class="count">${esc(projName(row.project))}</span></div>
    <div class="t">${link(href.ticket(row.project, row.subject), subjectTitle(row))}${row.title ? ` <span class="count tech">${esc(row.subject)}</span>` : ''}</div>
    <div class="s">${esc(rowSays(row))}</div>
    ${run && !run.legacy ? miniSteps(run) : ''}
    <div class="f">${row.live ? `<span class="badge live">${row.live} open</span>` : ''}<span>${esc(ago(row.last))}</span><span>${esc(tok(row.tokens_split ? row.tokens_new : row.tokens))} ${row.tokens_split ? 'new tokens' : 'tokens'}</span><span>${plural(row.sessions.length, 'session')}</span>${row.commits ? `<span>${plural(row.commits, 'commit')}</span>` : ''}${row.alerts ? `<span class="badge">${plural(row.alerts, 'alert')}</span>` : ''}</div>
  </article>`;
}

function alertList(list) {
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
  const item = (h, ico, text, right = '') => `<a class="nav-item${route === h ? ' active' : ''}" href="${esc(h)}"><span class="nav-ico" aria-hidden="true">${ico}</span><span class="grow">${esc(text)}</span>${right}</a>`;
  const top = s.alerts.filter((a) => a.severity === 'critical' || a.severity === 'high').length;
  const needs = s.runs.filter((r) => r.waiting).length + s.sessions.filter((x) => sessionState(x) === 'idle').length;
  const projects = [...s.projects].sort((a, b) => (b.live - a.live) || (ms(b.last) - ms(a.last)) || a.id.localeCompare(b.id));
  const active = projects.filter((p) => p.subjects || p.live);
  const quiet = projects.filter((p) => !p.subjects && !p.live);
  const projItem = (p) => item(href.project(p.id), '◧', projName(p.id), `${p.live ? `<span class="badge live" title="open sessions">${p.live}</span>` : ''}`);
  $('#rail').innerHTML = `
    <div class="brand"><div class="brand-mark" aria-hidden="true">◎</div><div>Cockpit<small>your agents, live</small></div></div>
    <nav class="nav-group" aria-label="Views"><h4>Views</h4>
      ${item('#/', '◉', 'Now', needs ? `<span class="badge" title="waiting for you">${needs}</span>` : '')}
      ${item('#/work', '▦', 'Work board')}
      ${item('#/alerts', '⚑', 'Alerts', top ? `<span class="badge critical">${top}</span>` : '')}
      ${item('#/tokens', '▤', 'Tokens')}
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
        ${card('', needs.length ? `<div class="list">${needs.slice(0, shown('needs') ? needs.length : NEED_MAX).map(needRow).join('')}</div>${needs.length > NEED_MAX ? `<div style="padding:10px 16px">${reveal('needs', `${needs.length - NEED_MAX} more`)}</div>` : ''}` : empty('Nothing waits for you.'), { flush: true, cls: 'no-head' })}
        ${dormant.length ? `<div>${reveal('dormant', plural(dormant.length, 'asleep session'))}</div>${shown('dormant') ? `<div class="tiles">${dormant.map(sessionTile).join('')}</div>` : ''}` : ''}
        <div class="section-title"><h2>Finished since you last looked</h2><span class="hint">since ${esc(clock(lastSeen))}</span><div class="right"><button class="btn" id="seen">Mark as seen</button></div></div>
        ${card('', finished.length ? `<div class="list">${finished.slice(0, 12).map((x) => { const row = s.subjects.find((r) => r.project === x.project && r.subject === x.subject); const n = row?.notes?.at(-1); return `<a class="row" href="${esc(href.session(x.id))}"><div class="main"><div class="title">${esc(subjectTitle(row ?? x))} <span class="count">· ${esc(sesName(x))}</span></div><div class="meta"><span>${esc(dur(x.active_min))} of work</span><span class="sep">${esc(tok(x.tokens_new ?? x.tokens_total))} ${x.tokens_new != null ? 'new' : ''} tokens</span>${x.commits.length ? `<span class="sep">${plural(x.commits.length, 'commit')}</span>` : ''}${tech(x.flags.map((f) => `<span class="sep">${esc(f.replaceAll('_', ' '))}</span>`).join(''))}</div></div><div class="side">${n ? pill(n.result) : ''}<div class="count">${esc(ago(x.ended ?? x.last))}</div></div></a>`; }).join('')}</div>` : empty('Nothing new since your last look.'), { flush: true, cls: 'no-head' })}
      </div>
      <div class="grid">
        <div class="section-title" id="look"><h2>Needs a look</h2><span class="hint">serious, on open work or new since your last look</span>${minor ? `<div class="right"><a class="chip" href="#/alerts">${minor} more in Alerts</a></div>` : ''}</div>
        ${card('', alertList(top.slice(0, 8)), { flush: true, cls: 'no-head' })}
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
    <button class="chip${S.older ? ' on' : ''}" data-toggle="older">${S.older ? '✓ ' : ''}Older than a week</button></div>`;
}

function board(rows) {
  const q = S.q.toLowerCase();
  rows = rows.filter((r) => !q || subjectTitle(r).toLowerCase().includes(q) || r.subject.toLowerCase().includes(q));
  const COLS = [['working', 'Working', 'var(--accent)'], ['needs', 'Needs you', 'var(--warning)'], ['active', 'Active today', 'var(--s3)'], ['quiet', 'Quiet this week', 'var(--axis)'], ['older', 'Older', 'var(--surface-3)']];
  const sortRows = (list) => list.sort((a, b) => ms(b.last) - ms(a.last));
  if (S.group === 'status') {
    const cols = COLS.filter(([k]) => k !== 'older' || S.older);
    return `<div class="board" style="grid-template-columns:repeat(${cols.length}, minmax(250px, 1fr))">${cols.map(([k, l, c]) => { const list = sortRows(rows.filter((r) => laneOfRow(r) === k)); return `<div class="col"><div class="col-head"><span class="dot" style="background:${c}"></span>${esc(l)}<span class="count">${list.length}</span></div>${list.length ? list.slice(0, shown(`col-${k}`) ? list.length : 12).map(workCard).join('') : '<div class="empty">—</div>'}${list.length > 12 ? reveal(`col-${k}`, `${list.length - 12} more`) : ''}</div>`; }).join('')}</div>`;
  }
  const keyOf = { project: (r) => projName(r.project), kind: (r) => (KIND[r.kind] ?? KIND.ticket)[0], playbook: (r) => pbName(runsOf(r).at(-1)?.playbook) || 'No playbook run', plan: (r) => (r.kind === 'plan' ? subjectTitle(r) : r.kind === 'ticket' ? `Tickets · ${projName(r.project)}` : (KIND[r.kind] ?? KIND.ticket)[0]) }[S.group];
  rows = rows.filter((r) => S.older || laneOfRow(r) !== 'older');
  const groups = new Map();
  for (const r of sortRows(rows)) { const k = keyOf(r); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
  if (!groups.size) return `<div class="card">${empty('No work matches.')}</div>`;
  return [...groups.entries()].sort((a, b) => ms(b[1][0].last) - ms(a[1][0].last)).map(([k, list]) => `<details class="group" open><summary>${esc(k)} <span class="count">${list.length}</span>${list.some((r) => laneOfRow(r) === 'needs') ? ' <span class="pill wait">needs you</span>' : ''}${list.some((r) => laneOfRow(r) === 'working') ? ' <span class="pill busy">working</span>' : ''}</summary><div class="cards">${list.map(workCard).join('')}</div></details>`).join('');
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
    ${card('Alerts', alertList(list), { hint: `${list.length} shown`, flush: true })}`;
}

function viewProject(id) {
  const s = S.snap;
  const p = s.projects.find((x) => x.id === id);
  if (!p) return empty(`No project ${id}.`);
  const all = s.subjects.filter((r) => r.project === id);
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
    <div class="hero"><div><h1>${esc(projName(id))}</h1><div class="status-text">${count('working') ? `${pill('busy', `${count('working')} working`)}` : ''}${count('needs') ? pill('idle', `${count('needs')} need you`) : ''}${count('active') ? pill('active', `${count('active')} active today`) : ''}<span class="muted">${plural(all.length, 'subject')} · last activity ${esc(ago(p.last))}</span></div>
    <div class="meta">${p.registered ? '' : 'Work whose folder matches no registered project. '}${p.lessons ? `${plural(p.lessons, 'lesson')} waiting for triage in the Vault inbox.` : ''}</div></div></div></div>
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
  const runs = runsOf(row);
  const pick = runs.find((r) => r.id === (runId ?? S.pickRun)) ?? runs.at(-1);
  const sessions = s.sessions.filter((x) => row.sessions.includes(x.id)).map((x) => ({ ...x, linkKind: pick ? (x.runs.find((l) => l.run === pick.id)?.link ?? 'subject') : 'subject' })).sort((a, b) => ms(a.started) - ms(b.started));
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
  const statusLine = run ? runSays(run) : rowSays(row);
  const alerts = s.alerts.filter((a) => a.project === project && a.subject === subject && (S.details || a.severity !== 'low'));
  const sesCards = sessions.slice().reverse().map((x) => `<a class="row" href="${esc(href.session(x.id))}"><div class="main"><div class="title">${esc(sesName(x))} ${x.live ? pill(sessionState(x)) : ''} ${x.linkKind === 'confirmed' ? '<span class="pill link-confirmed">worked on this run</span>' : x.linkKind === 'probable' ? '<span class="pill link-probable">probably this run</span>' : ''}</div><div class="meta"><span>${esc(termName(x))}</span><span class="sep">${esc(sessionSays(x))}</span><span class="sep">${esc(dur(x.active_min))} active</span><span class="sep">${esc(tok(x.tokens_new ?? x.tokens_total))} ${x.tokens_new != null ? 'new' : ''} tokens</span>${x.agents.length ? `<span class="sep">${plural(x.agents.length, 'subagent')}</span>` : ''}${tech(`<span class="sep">${x.linkKind === 'subject' ? 'same subject' : `${x.linkKind} link to this run`}</span>${x.flags.map((f) => `<span class="sep">${esc(f.replaceAll('_', ' '))}</span>`).join('')}`)}</div>${x.live && sessionState(x) === 'idle' && sessionAsks(x) ? `<div class="say" style="margin-top:4px">${esc(sessionAsks(x, 260))}</div>` : ''}</div><div class="side">${esc(clock(x.started))}</div></a>`).join('');
  return `
    <div><div class="crumbs">${link(href.project(project), projName(project))} / ${esc((KIND[row.kind] ?? KIND.ticket)[0].toLowerCase())}</div>
    <div class="hero"><div style="flex:1;min-width:0">${kindChip(row.kind)}<h1>${esc(subjectTitle(row))}</h1>
      <div class="status-text">${pick ? pill(pick.status) : pill(laneOfRow(row) === 'working' ? 'busy' : laneOfRow(row) === 'needs' ? 'idle' : 'ended', laneOfRow(row) === 'working' ? 'working' : laneOfRow(row) === 'needs' ? 'waiting for you' : 'no open run')}<span>${esc(statusLine)}</span></div>
      <div class="meta">${row.title ? `${esc(row.subject)} · ` : ''}${row.sessions.length ? `${plural(row.sessions.length, 'session')} · ${esc(dur(row.active_min))} of agent time · ${esc(tok(row.tokens_split ? row.tokens_new : row.tokens))} ${row.tokens_split ? 'new tokens' : 'tokens'} · ${plural(row.commits, 'commit')}` : 'no session recorded for it'} · last activity ${esc(ago(row.last))}</div></div>
      <div class="actions">${tabs}</div></div></div>
    ${alerts.length ? card('Needs a look', alertList(alerts), { flush: true }) : ''}
    ${run ? card(run.legacy ? 'Old-format run' : `${pbName(run.playbook)} run ${runNo(run)}`, run.legacy ? `<div class="notice">This run was written before the run contract (state.md, no ledger), so there are no phases to show. Its files are below.</div>` : `${stepper(run)}${run.progress ? `<p class="say" style="margin:16px 0 12px">${esc(run.progress)}</p>` : ''}${budget}<div style="margin-top:14px">${facts}</div>`, { hint: run.legacy ? '' : `started ${clock(run.started)} · updated ${ago(run.updated)}` }) : ''}
    ${run?.waiting ? card('What it waits for from you', `<div class="list"><div class="row"><div class="main"><div class="title">${esc(run.waiting.sheet_title ?? `Your answer at ${run.waiting.gate ?? run.next}`)}</div><div class="meta"><span>gate ${esc(run.waiting.gate ?? run.next)}</span><span class="sep">waiting for ${esc(dur(minsSince(run.waiting.since)))}</span>${run.waiting.sheet_file ? `<span class="sep mono">${esc(run.waiting.sheet_file)}</span>` : ''}</div></div>${run.waiting.sheet_file ? `<button class="btn primary" data-file="${esc(run.waiting.sheet_file)}" data-runid="${esc(run.id)}">Open the sheet</button>` : pill(run.status)}</div>
      ${(run.waiting.items ?? []).map((i) => `<div class="row"><div class="main say">${esc(i)}</div></div>`).join('')}
      ${run.waiting.answer_hint ? `<div class="row"><div class="main"><b>How to answer:</b> ${esc(run.waiting.answer_hint)}</div></div>` : ''}
      ${(run.handoff?.open ?? []).map((o) => `<div class="row"><div class="main muted">Open: ${esc(o)}</div></div>`).join('')}
      ${(() => { const asking = sessions.filter((x) => x.live && sessionState(x) === 'idle' && x.linkKind !== 'subject'); return asking.map((x) => `<a class="row" href="${esc(href.session(x.id))}"><div class="main"><div class="title">Reply in ${esc(termName(x))}</div><div class="meta">${esc(sessionAsks(x, 300) || sessionSays(x))}</div></div>${pill('idle', 'answer there')}</a>`).join(''); })()}</div>`, { flush: true }) : ''}
    ${card('Timeline', `${shown('timeline') || !run || run.legacy ? timeline(run, sessions) : `<div class="say muted" style="margin-bottom:10px">Every step, gate, answer and session on one time axis.</div>`}${run && !run.legacy ? reveal('timeline', 'detailed timeline') : ''}`, { hint: 'phases from the playbook; sessions on the same time axis' })}
    ${sessions.length ? card('Sessions on this subject', `<div class="list">${sesCards}</div>`, { flush: true, hint: plural(sessions.length, 'session') }) : ''}
    ${row.notes.length ? card('Outcome notes', `<div class="list">${row.notes.slice().reverse().map((n) => `<div class="row"><div class="main"><div class="meta"><span>${esc(clock(n.ts))}</span></div>${n.left ? `<div class="say"><b>Left:</b> ${esc(n.left)}</div>` : ''}${n.wrong ? `<div class="say"><b>Went wrong:</b> ${esc(n.wrong)}</div>` : ''}${n.lesson ? `<div class="say"><b>Lesson:</b> ${esc(n.lesson)}</div>` : ''}</div>${pill(n.result)}</div>`).join('')}</div>`, { flush: true }) : ''}
    ${run && ev.length ? card('Evidence', `${shown('evidence') ? `<div class="list">${ev.map((e) => `<div class="row"><div class="main"><div class="say">${esc(e.claim)}</div>${tech(`<div class="meta mono">${esc(e.id)} · ${esc(e.artifact ?? '')}</div>`)}</div><div class="side">${pill(e.status)}</div></div>`).join('')}</div>` : ''}<div style="padding:10px 16px">${reveal('evidence', `${ev.length} evidence records`)}</div>`, { flush: true, hint: `${evCount('confirmed')} confirmed · ${evCount('probable')} probable · ${evCount('refuted')} refuted` }) : ''}
    ${run?.files?.length ? card('Run files', `<div class="files">${mainFiles.map(fileLink).join('')}</div>${otherFiles.length ? `${shown('files') ? `<div class="files">${otherFiles.map(fileLink).join('')}</div>` : ''}<div style="padding:0 16px 12px">${reveal('files', `${otherFiles.length} evidence and working files`)}</div>` : ''}`, { flush: true, hint: 'opens as plain text' }) : ''}`;
}

async function viewSession(id) {
  const lite = S.snap.sessions.find((x) => x.id === id);
  if (!lite) return empty('This session is not in the snapshot.');
  const x = { ...lite, ...((await detail('session', id)) ?? {}) };
  const row = S.snap.subjects.find((r) => r.project === x.project && r.subject === x.subject);
  const st = sessionState(x);
  const agents = x.agents.length ? `<div class="table-wrap"><table><thead><tr><th>Subagent</th><th>Result</th><th class="num">Minutes</th><th class="num">Tokens</th></tr></thead><tbody>${x.agents.map((a) => `<tr><td><b>${esc(a.type)}</b><div class="sub">${esc(a.desc ?? '')}${a.by ? tech(` · launched by ${esc(a.by)}`) : ''}</div></td><td>${pill(a.result)}</td><td class="num">${esc(a.active_min ?? '—')}</td><td class="num">${esc(a.tokens != null ? tok(a.tokens) : '—')}</td></tr>`).join('')}</tbody></table></div>` : empty('No subagents.');
  const checks = x.checks ?? [];
  const red = checks.filter((c) => c.exit && c.exit !== 0).length;
  const checkList = `<div class="list">${checks.slice().reverse().map((c) => `<div class="row"><div class="main"><div class="title mono" style="white-space:normal;font-weight:400">${esc(c.cmd)}</div><div class="meta"><span>${esc(c.kind)}</span><span class="sep">${esc(clock(c.ts))}</span>${c.by ? `<span class="sep">${esc(c.by)}</span>` : ''}</div></div><div class="side">${c.exit === 0 ? pill('ok', 'green') : c.exit == null ? pill('unknown', 'no exit code') : pill('fail', `red · exit ${c.exit}`)}</div></div>`).join('')}</div>`;
  const runLinks = x.runs.length ? x.runs.map((r) => `<a class="row" href="${esc(href.run(r.run))}"><div class="main">${esc(r.run)}</div><span class="pill link-${r.link}">${esc(r.link)}</span></a>`).join('') : empty('Not linked to a playbook run.');
  return `
    <div><div class="crumbs">${link(href.project(x.project), projName(x.project))} / ${x.subject ? link(href.ticket(x.project, x.subject), subjectTitle(row ?? x)) : 'unfiled'} / session</div>
    <div class="hero"><div style="flex:1;min-width:0"><span class="kind">Session</span><h1>${esc(sesName(x))}</h1><div class="status-text">${pill(st)}<span>${esc(sessionSays(x))}</span></div>
      <div class="meta">${esc(termName(x))} · ${esc(clock(x.started))} → ${x.live ? 'still open' : esc(clock(x.ended ?? x.last))} · ${esc(dur(x.active_min))} active · ${esc(plural(x.owner_turns, 'message'))} from you${tech(` · <span class="mono">${esc(x.id)}</span>`)}</div>
      ${(() => { const on = sessionRun(x); return on ? `<div class="meta">Works on ${link(href.run(on.run.id), on.text)}${on.link === 'probable' ? ' <span class="muted">(probable: same subject and time)</span>' : ' <span class="muted">(its tool calls wrote to this run)</span>'}</div>` : ''; })()}</div>
      <div class="actions">${ring(x.peak_context, x.context_window, 76)}${openBtn(x)}<button class="chip" data-copy="${esc(`claude --resume ${x.id}`)}" title="Copy a command that resumes this session">Copy resume command</button></div></div></div>
    ${x.live && (x.asking?.length || x.last_text) ? card(x.asking?.length ? 'It is asking you' : st === 'busy' ? 'What it said last' : 'Its last message to you', `${x.asking?.length ? `<div class="list">${x.asking.map((q) => `<div class="row"><div class="main say"><b>${esc(q)}</b></div></div>`).join('')}</div>` : ''}${x.last_text ? `<p class="say" style="margin:${x.asking?.length ? '10px' : '0'} 0 0;white-space:pre-wrap">${esc(x.last_text)}</p>` : ''}<p class="muted" style="margin:10px 0 0;font-size:12px">From the session's transcript, credentials redacted, first ${esc('700')} characters. Answer in ${esc(termName(x))}.</p>`) : ''}
    ${x.live && x.activity ? card('Activity', `<div style="display:flex;gap:24px;align-items:flex-end;flex-wrap:wrap"><div class="doing ${st === 'idle' ? 'wait' : ''}" style="flex:1;min-width:240px">${st === 'busy' ? '<span class="spin"></span>' : '⏸'}<span>${esc(sessionSays(x))}</span></div>${spark(x.activity.buckets)}</div>`) : ''}
    ${card('Tokens', `<div class="facts" style="margin-bottom:14px"><div class="fact"><b>${esc(tok(x.tokens_new))}</b>new work</div><div class="fact"><b>${esc(tok(x.tokens_by?.cache_read))}</b>context re-read</div><div class="fact"><b>${esc(tok(x.tokens_total))}</b>total recorded</div><div class="fact"><b>${pct(x.tokens_agents, x.tokens_total)} %</b>by subagents</div></div>${splitBar(x.tokens_by)}<p class="say muted" style="margin:12px 0 0">Every turn re-sends the conversation; the API serves it from cache. Those re-reads are real, cheap and not new work, which is why totals look huge.${x.tokens_by?.source === 'transcript' ? tech(' Split read from the transcript (the digest has none yet: gap G1).') : ''}</p>`)}
    <div class="grid g-2">
      ${card('Subagents', agents, { flush: true, hint: plural(x.agents.length, 'subagent') })}
      <div class="grid">${card('Playbook runs', `<div class="list">${runLinks}</div>`, { flush: true })}${card('Checks and commits', `<div class="facts" style="padding:0 0 10px"><div class="fact"><b>${checks.length - red}</b>green checks</div><div class="fact"><b>${red}</b>red checks</div><div class="fact"><b>${x.commits.length}</b>commits</div><div class="fact"><b>${x.edits}</b>file edits</div></div>${checks.length ? `${shown('checks') ? checkList : ''}${reveal('checks', `${checks.length} check commands`)}` : ''}${x.commits.length ? tech(`<div class="list" style="margin-top:10px">${x.commits.map((c) => `<div class="row"><div class="main"><span class="mono">${esc(c.sha)}</span> <span class="count">${esc(c.branch ?? '')}</span></div><div class="side">${esc(clock(c.ts))}</div></div>`).join('')}</div>`) : ''}`)}</div>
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
    ${withSplit.length < ses.length ? `<div class="notice">${ses.length - withSplit.length} of ${ses.length} sessions in this range have no split (their transcript is gone and the digest predates gap G1); they count only in "recorded".</div>` : ''}
    ${card('New work per day, by project', stackedBars(rows, series))}
    <div class="grid g-2">${card('Biggest sessions by new work', hbars(top), { flush: true })}<div class="grid">${card('By project', hbars(byProject), { flush: true })}${card('By kind of work', hbars(byKind), { flush: true })}</div></div>
    ${card('Biggest subagents', agents.length ? `<div class="table-wrap"><table><thead><tr><th>Subagent</th><th>Session</th><th class="num">Tokens (all kinds)</th></tr></thead><tbody>${agents.map((a) => `<tr><td><b>${esc(a.type)}</b><div class="sub">${esc(a.desc ?? '')}</div></td><td>${link(href.session(a.session.id), sesName(a.session))}</td><td class="num">${esc(tok(a.tokens))}</td></tr>`).join('')}</tbody></table></div>` : empty('No subagent tokens in range.'), { flush: true, hint: 'subagent totals include their cache re-reads' })}`;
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

window.addEventListener('hashchange', () => { S.pickRun = null; S.show.clear(); $('#rail').classList.remove('open'); render().then(() => { window.scrollTo(0, 0); $('#main').focus({ preventScroll: true }); }); });
document.addEventListener('focusout', (e) => { if (S.pending && $('#main').contains(e.target)) setTimeout(() => { if (!/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName ?? '')) render(); }, 0); });
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-sev],[data-range],[data-run],[data-file],[data-copy],[data-show],[data-group],[data-toggle],[data-open-session],#seen');
  if (!t) return;
  if (t.dataset.openSession) { openInVsCode(t); return; }
  if (t.id === 'seen') { store.set('cockpit.lastSeen', String(Date.now())); render(); return; }
  if (t.dataset.sev) S.sev = t.dataset.sev;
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

// Playbook runs (plan 026 slice 5, for plan 025 slice 3 and plan 024 slices 2 to 4): one line each, opening in place.
// A ticket stacks its own; #/runs lists them all. Pure markup but for the run details an open item reads.
import { dur, plural, tok } from '../../../shared/format.mjs';
import { ms } from '../../../shared/time.mjs';
import { PARTS, progressVerdict } from '../../../shared/verdict.mjs';
import { detail } from '../api.js';
import { stageGantt, stepper } from '../charts/run.js';
import { ago, clock } from '../clock.js';
import { currentLane, pbName, repoName, sesName } from '../derive.js';
import { html } from '../html.js';
import { S, shown } from '../state.js';
import { runFlow } from './flow.js';
import { card, href, link, pageOf, pill, reveal, tech, tipAttr } from './parts.js';

const CLOSED = new Set(['done', 'partial', 'abandoned']);
const VERDICTS = { 'PASS WITH NOTES': ['partial', 'Pass with notes'], PASS: ['ok', 'Pass'], FAIL: ['bad', 'Fail'], FAILED: ['bad', 'Fail'], BLOCKED: ['bad', 'Blocked'] };

/** A run's number in its task: r2. */
export const runNo = (r) => /-(r\d+)$/.exec(r.folder ?? '')?.[1] ?? r.run ?? '';

/** Whether a run has ended. */
export const closedRun = (run) => CLOSED.has(run?.status);

/** A finished run's verdict, or null: what its report states, else its progress line. An abandoned run has none. The
 *  pill says where it comes from. */
export function verdictOf(run) {
  if (run?.status !== 'done' && run?.status !== 'partial') return null;
  const v = run.verdict ?? progressVerdict(run.progress);
  return v ? { cls: VERDICTS[v][0], word: VERDICTS[v][1] } : null;
}

/** Why it failed or stopped, in a line on its row (owner, 2026-11-08). The run's body has the whole of it. */
export const runWhy = (run) => (run.why?.line ? html`<span class="rwhy">${run.why.line}</span>` : '');

const SEVERITY_CLASS = { critical: 'bad', high: 'bad', medium: 'partial' };

/** Why it failed or stopped, from its report: the outcome, the matrix, the findings worst first (each opens its record),
 *  what is not done and the next step. */
function whyBox(run) {
  const w = run.why;
  if (!w?.outcome && !w?.findings?.length && !w?.not_done?.length) return '';
  const failed = verdictOf(run)?.cls === 'bad';
  const list = (label, tag, items) => (items?.length ? html`<div class="rwhy-label">${label}</div>${tag === 'ol'
    ? html`<ol class="rwhy-list">${items.map((x) => html`<li>${x}</li>`)}</ol>` : html`<ul class="rwhy-list">${items.map((x) => html`<li>${x}</li>`)}</ul>`}` : '');
  return html`<div class="rwhy-box${failed ? ' bad' : ''}"><h3 class="sub-h">${failed ? 'Why it failed' : 'Why it stopped'}</h3>${w.outcome ? html`<p class="say">${w.outcome}</p>` : ''}${
    w.matrix ? html`<p class="hint">Criteria: ${w.matrix}</p>` : ''}${
    w.findings?.length ? html`<div class="rwhy-label">Findings</div><ul class="rwhy-list rwhy-findings">${w.findings.map((x) => html`<li><span class="pill ${SEVERITY_CLASS[x.severity.toLowerCase()] ?? ''}">${x.severity}</span> <a href="#" data-file="${x.file}" data-runid="${run.id}">${x.id}: ${x.title}</a></li>`)}</ul>` : ''}${
    list('Not done', 'ul', w.not_done)}${list('Next', 'ol', w.next)}</div>`;
}

/** The progress line without what the row already says: the task, its state, and "spend" (one time measure, plan 024). */
export function progressSays(run) {
  const self = new Set([run.subject, `${run.subject} ${run.run ?? ''}`.trim(), run.status]);
  return String(run.progress ?? '').split(PARTS).map((p) => p.trim().replace(/\s*\(estimate [^)]*\)$/, ''))
    .filter((p) => p && !self.has(p) && !/^spend\b/i.test(p)).join(' · ');
}

/** What a run spent against its estimate, once on the page (plan 024 slice 2). */
function spentText(run) {
  if (run.elapsed_min == null) return run.estimate_min != null ? `estimate ${dur(run.estimate_min)}` : '';
  return `spent ${dur(run.elapsed_min)}${run.estimate_min != null ? ` of ${dur(run.estimate_min)}` : ''}`;
}

/** New tokens of the sessions surely linked to it. */
function runTokens(run) {
  const ids = new Set((run.sessions ?? []).filter((l) => l?.link === 'confirmed').map((l) => l.id));
  return ids.size ? S.snap.sessions.filter((x) => ids.has(x.id)).reduce((n, x) => n + (x.tokens_new ?? 0), 0) : 0;
}

/** Its phases in small. Inside a link (inLink) it takes no tab stop of its own. */
export function miniSteps(run, { inLink = false } = {}) {
  if (!run || run.legacy || !run.timeline?.lanes?.length) return '';
  const lanes = run.timeline.lanes;
  const idx = Math.max(0, lanes.indexOf(currentLane(run)));
  const closed = CLOSED.has(run.status);
  const tip = [`${pbName(run.playbook)}: phase ${idx + 1} of ${lanes.length}`, lanes.map((l) => l.title).join(' → ')];
  return html`<span class="steps" role="img" aria-label="${pbName(run.playbook)}: phase ${idx + 1} of ${lanes.length}, ${lanes[idx]?.title ?? ''}" ${inLink ? html`data-tip="${tip.join('\n')}"` : tipAttr(tip)}>${
    lanes.map((l, i) => html`<span class="${closed || i < idx ? 'done' : i === idx ? 'now' : ''}"></span>`)}${closed ? '' : html`<em>${lanes[idx]?.title ?? ''}</em>`}</span>`;
}

/** Its state, and its verdict once closed. A run at a gate names the gate. */
export function runMarks(run) {
  const v = verdictOf(run);
  const blocked = run.status === 'blocked' || run.status === 'waiting-review';
  return html`${run.waiting && !blocked ? html`<span class="pill wait"><span class="i" aria-hidden="true">⏸</span>waits at ${run.waiting.gate ?? run.next ?? 'a gate'}</span>` : pill(run.legacy ? 'legacy' : run.status)}${
    v ? html` <span class="pill ${v.cls}" title="The verdict in its report or progress line">${v.word}</span>` : ''}${
    run.mode === 'hyper' ? html` <span class="pill hyper" title="Hyper mode: it passes its gates on the recommended option and lists what it assumed (a run of the earlier autonomous pilot: its go-ahead only)">hyper</span>` : ''}`;
}

/** What hyper mode chose for the owner (plan 042): each one is the owner's to read, and to undo in the PR. */
function assumedBox(run) {
  const list = run.assumed ?? [];
  return list.length ? html`<div class="rwhy"><div class="rwhy-label">Assumed for you</div><ul class="rwhy-list">${
    list.map((x) => html`<li>${x.sheet} item ${x.item}${x.option ? html`: <b>${x.option}</b>` : ''}${x.ts ? html` <span class="muted">${clock(x.ts)}</span>` : ''}</li>`)}</ul></div>` : '';
}

/** The row's facts: when, what it spent, what it cost. */
export function runFacts(run) {
  const n = runTokens(run);
  return html`<span class="rclip"><span class="oline-facts"><span>${run.started ? clock(run.started) : 'not started'}</span>${
    spentText(run) ? html`<span title="From the run's state file: it can include the time it waited for you">${spentText(run)}</span>` : ''}${
    n ? html`<span title="New tokens of the sessions surely linked to it; a session that ran two runs counts in both">${tok(n)} new tokens</span>` : ''}${
    run.updated && !CLOSED.has(run.status) ? html`<span>updated ${ago(run.updated)}</span>` : ''}</span></span>`;
}

/** What it did, in order: its steps, gates and answers. */
function didList(run) {
  const marks = (run.timeline?.marks ?? []).filter((m) => m.kind === 'step' || m.kind === 'gate' || m.kind === 'answer');
  const { items, pager } = pageOf(`did-${run.id}`, marks, 15);
  return html`<ol class="rmarks">${items.map((m) => html`<li class="rm-${m.kind}"><span class="rmarks-t">${clock(m.ts)}</span><span>${m.kind === 'gate' ? '◆ ' : ''}${m.label ?? m.kind}${
    m.result ? html` <b>${m.result}</b>` : ''}${m.detail ? html` <span class="muted">${String(m.detail)}</span>` : ''}</span></li>`)}</ol>${pager}`;
}

/** An open run: where it stands at once; its stages, steps, evidence and files one click away. */
export function runBody(run, project) {
  const ev = run?.evidence ?? [];
  const evCount = (st) => ev.filter((e) => e.status === st).length;
  const marks = run?.timeline?.marks ?? [];
  const facts = run && !run.legacy ? html`<div class="facts"><div class="fact"><b>${
    marks.filter((m) => m.kind === 'step').length}</b>steps done</div><div class="fact"><b>${
      marks.filter((m) => m.kind === 'gate' && m.result === 'pass').length}</b>gates passed</div><div class="fact"><b>${
        evCount('confirmed')}</b>confirmed facts</div><div class="fact"><b>${evCount('probable')}</b>probable</div>${evCount('refuted')
          ? html`<div class="fact"><b>${evCount('refuted')}</b>refuted ideas</div>` : ''}<div class="fact"><b>${
            (run.side_effects ?? []).length}</b>commits, pushes, PRs</div><div class="fact"><b>${(run.reviews ?? []).length}</b>review rounds</div></div>` : '';
  const budget = run && !run.legacy && (run.estimate_min != null || run.stop_at_min != null) ? (() => {
    const max = Math.max(run.elapsed_min ?? 0, run.stop_at_min ?? 0, run.estimate_min ?? 0, 1) * 1.08;
    const pos = (v) => `${Math.min(100, (100 * v) / max)}%`;
    return html`<div class="budget"><div class="track"><div class="fill" style="width:${pos(run.elapsed_min ?? 0)};${
      run.stop_at_min != null && run.elapsed_min >= run.stop_at_min ? 'background:var(--critical)' : ''}"></div>${run.estimate_min != null
        ? html`<div class="mark" style="left:${pos(run.estimate_min)}" title="estimate"></div>` : ''}${run.stop_at_min != null
          ? html`<div class="mark stop" style="left:${pos(run.stop_at_min)}" title="stop point"></div>`
            : ''}</div>${run.stop_at_min != null ? html`<div class="legend"><span><i class="line sw-critical"></i>stop point ${dur(run.stop_at_min)}</span></div>` : ''}</div>`;
  })() : '';
  const TEXT = /\.(?:md|txt|yaml|yml|json|jsonl|log|csv|cjs|mjs|js|ts|tsx|patch|diff)$/i;
  const fileLink = (f) => (TEXT.test(f) ? html`<a href="#" data-file="${f}" data-runid="${run.id}">${f}</a>` : html`<span>${f}</span>`);
  const mainFiles = (run?.files ?? []).filter((f) => !/^(work|evidence|subagents)\//.test(f) && !/^(ledger\.jsonl|state\.yaml)$/.test(f));
  const otherFiles = (run?.files ?? []).filter((f) => !mainFiles.includes(f));
  const repos = run && !run.legacy && run.repos?.length ? html`<div class="meta mt-10">${run.repos.map((r) => html`<span>${repoName(project, r.key)}${r.branch
    ? html` on <span class="mono">${r.branch}</span>` : ''}</span>`).flatMap((m, i) => (i ? [html`<span class="sep"></span>`, m] : [m]))}</div>` : '';
  const key = (k) => `${k}-${run.id}`;
  if (run.legacy) return html`<div class="notice">This run was written before the run contract (state.md, no ledger), so there are no phases to show. Its files are below.</div><div class="files">${(run.files ?? []).map(fileLink)}</div>`;
  const says = progressSays(run);
  const stages = stageGantt(run);
  const unusual = run.waiting && (run.status === 'blocked' || run.status === 'waiting-review');
  const phasesOn = S.details || unusual || shown(key('stages'));
  const stepsN = marks.filter((m) => m.kind === 'step').length, gatesN = marks.filter((m) => m.kind === 'gate').length;
  const evPage = pageOf(key('evidence'), ev);
  return html`${says ? html`<p class="say progress-line">${says}${run.state_behind
      ? html` <span class="hint">(from its state file, which is behind its ledger: the run is at gate ${run.waiting?.gate ?? '?'})</span>` : ''}</p>` : ''}
    ${whyBox(run)}${assumedBox(run)}${budget}${repos}${phasesOn ? html`<div class="mt-14">${stepper(run)}</div>` : ''}
    <div class="rmore">${S.details || (unusual && !stages) ? '' : reveal(key('stages'), unusual ? 'stages over time' : stages ? 'phases and stages over time' : 'phases')}${
      marks.length && !S.details ? reveal(key('did'), `what it did: ${plural(stepsN, 'step')}, ${plural(gatesN, 'gate')}`) : ''}${
      ev.length ? reveal(key('evidence'), plural(ev.length, 'evidence record')) : ''}${
      run.files?.length ? reveal(key('files'), plural(run.files.length, 'file')) : ''}</div>
    ${stages && (S.details || shown(key('stages'))) ? html`<h3 class="sub-h">Stages over time</h3>${stages}` : ''}
    ${S.details || shown(key('did')) ? html`${facts}${didList(run)}` : ''}
    ${shown(key('evidence')) ? html`<h3 class="sub-h">Evidence <span class="hint">${evCount('confirmed')} confirmed · ${evCount('probable')} probable · ${evCount('refuted')} refuted</span></h3>${evPage.pager}<div class="list">${
      evPage.items.map((e) => html`<div class="row"><div class="main"><div class="say">${e.claim}</div>${tech(html`<div class="meta mono">${e.id} · ${
        e.artifact ?? ''}</div>`)}</div><div class="side">${pill(e.status)}</div></div>`)}</div>` : ''}
    ${shown(key('files')) ? html`<h3 class="sub-h">Files <span class="hint">opens as plain text</span></h3><div class="files">${mainFiles.map(fileLink)}${otherFiles.map(fileLink)}</div>` : ''}`;
}

const prOf = (subject) => /^pr-.+-(\d+)$/.exec(subject ?? '')?.[1] ?? null;

/** A session's link; one filed under another subject says so (plan 028 D1: it worked on both). */
function sessionLink(x, row) {
  const own = x.subject === row.subject || (row.aliases ?? []).includes(x.subject);
  const where = /^adhoc-/.test(x.subject ?? '') ? 'ad hoc work' : x.subject;
  return html`<span>${link(href.session(x.id), sesName(x))}${own ? '' : html` <span class="hint">filed under ${where}</span>`}</span>`;
}

/** A task's runs, newest first: each one line, opening in place. `openId` opens by itself and a click turns any of them
 *  either way; the choice is kept per run and per direction, so what the operator opened or closed holds when `openId`
 *  moves to another run. `flow`: the ticket's flow, which each open run draws for itself. Then the sessions outside any
 *  run, as "Other work". */
export async function runsCard(row, runs, sessions, openId, flow = null) {
  if (!runs.length) return '';
  const named = (r) => sessions.filter((x) => (x.runs ?? []).some((l) => l.run === r.id));
  const sure = (x, r) => (x.runs ?? []).some((l) => l.run === r.id && l.link === 'confirmed');
  const whoLine = (label, list) => html`<span class="rclip rwho"><span class="oline-facts"><span>${label}</span>${list.map((x) => sessionLink(x, row))}</span></span>`;
  const inRun = new Set(runs.flatMap((r) => named(r).map((x) => x.id)));
  const other = sessions.filter((x) => !inRun.has(x.id));
  const items = await Promise.all([...runs].sort((a, b) => (ms(b.started) || 0) - (ms(a.started) || 0)).map(async (r) => {
    const auto = r.id === openId;
    const toggle = `run-${auto ? 'close' : 'open'}-${r.id}`;
    const open = auto !== shown(toggle);
    const full = open ? (await detail('run', r.id)) ?? r : r;
    const n = prOf(r.subject);
    const joined = r.subject !== row.subject ? S.snap.subjects.find((x) => x.project === r.project && x.subject === r.subject)?.alias_how : null;
    const who = named(r);
    return html`<li class="ritem ${open ? 'open ' : ''}${r.waiting ? 'waits' : ''}" id="run-${r.id}"><div class="ritem-head">
      <button class="ritem-toggle" data-show="${toggle}" aria-expanded="${String(open)}"><span class="ritem-chev" aria-hidden="true">${open ? '▾' : '▸'}</span><span class="ritem-main"><span class="ritem-title"><b>${pbName(r.playbook) || r.folder}</b> ${runNo(r)}${n ? html` <span class="count">PR #${n}</span>` : ''}</span>${runFacts(r)}${open ? '' : runWhy(r)}</span></button>
      <div class="ritem-side">${miniSteps(r)}${runMarks(r)}</div></div>
      ${open ? html`<div class="ritem-body">${joined === 'run' ? html`<p class="hint">Probable: joined by the session that ran it.</p>` : ''}${
        who.some((x) => sure(x, r)) ? whoLine('Ran by', who.filter((x) => sure(x, r))) : ''}${who.some((x) => !sure(x, r)) ? whoLine('Probably ran by', who.filter((x) => !sure(x, r))) : ''}${runFlow(flow, r.id)}${runBody(full, row.project)}</div>` : ''}</li>`;
  }));
  const rest = other.length ? html`<li class="ritem other"><div class="ritem-other"><b>Other work</b> <span class="count">${plural(other.length, 'session')}${other.length > 5 ? ', the latest 5' : ''}</span><span class="rclip rwho"><span class="oline-facts">${
    other.slice(-5).reverse().map((x) => sessionLink(x, row))}</span></span></div></li>` : '';
  return card('Playbook runs', html`<ol class="rstack">${items}${rest}</ol>`, { flush: true, hint: 'newest first; each opens in place' });
}

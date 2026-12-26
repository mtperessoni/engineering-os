// The playbooks board of #/runs: a card per playbook, each run's real time against its estimate, where the context goes
// and what costs most; one playbook adds its phases. Pure markup over GET /api/playbooks (tools/cockpit/playbooks.mjs).
import { cut, dur, pct, plural, tok } from '../../../shared/format.mjs';
import { STATUS, table } from '../../../shared/vocab.mjs';
import { hbars } from '../charts/bars.js';
import { pbName, projName, subjectTitle } from '../derive.js';
import { html } from '../html.js';
import { S } from '../state.js';
import { card, empty, href, pageOf, pill } from './parts.js';
import { runNo } from './runs.js';

const PHASE_COLORS = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)'];
const CLASS = table({
  work: ['the work itself', 'var(--axis)', 'Code, commands and searches: what the task needs.'],
  references: ['references', 'var(--s2)', "The playbook's reference files."],
  contract: ['shared contract', 'var(--s4)', 'The files the playbooks share: delivery contract, review contract, workspace.'],
  skill: ['SKILL.md', 'var(--s3)', "The playbook's own instructions."],
  records: ['run records', 'var(--s1)', 'Ledger commands and the files of the run folder.'],
});
const ORDER = ['work', 'references', 'contract', 'skill', 'records'];
const bytes = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : n >= 1e3 ? `${Math.round(n / 1e3)} KB` : `${n} B`);
const share = (p) => { const a = p.artifacts; const total = ORDER.reduce((n, k) => n + a[k].reread_est, 0); return { total, of: (...keys) => pct(keys.reduce((n, k) => n + a[k].reread_est, 0), total) }; };

/** The tokens of each phase in one bar. */
function phaseStrip(p) {
  const total = p.phases.reduce((n, x) => n + x.new, 0);
  if (!total) return '';
  const said = p.phases.map((x) => `${x.title} ${pct(x.new, total)} %`).join(', ');
  return html`<div class="pbstrip" role="img" aria-label="New tokens by phase: ${said}">${p.phases.map((x, i) => html`<span style="width:${(100 * x.new) / total}%;background:${PHASE_COLORS[i % PHASE_COLORS.length]}" data-tip="${x.title}\n${tok(x.new)} new tokens · ${dur(x.active_min)} active"></span>`)}</div>`;
}

/** The heaviest phase in words, so the bar can be read without hovering. */
function heaviestPhase(p) {
  const total = p.phases.reduce((n, x) => n + x.new, 0);
  if (!total) return '';
  const top = p.phases.reduce((a, b) => (b.new > a.new ? b : a));
  return html`<div class="pbphase">Most of it in ${top.title}: ${pct(top.new, total)} %</div>`;
}

function pbCard(p) {
  const cls = p.over_stop ? ' bad' : p.over_estimate ? ' warn' : '';
  const over = p.over_estimate - p.over_stop;
  const skill = p.weight;
  const signals = [
    p.over_stop ? html`<li class="bad">${p.over_stop} past its stop limit</li>` : '',
    over > 0 ? html`<li class="warn">${over} over its estimate</li>` : '',
    p.recording.calls ? html`<li>${plural(p.recording.calls, 'call')} only record: ${tok(p.recording.reread)} re-read</li>` : '',
    skill && !skill.declares_reads ? html`<li>${tok(skill.files_tokens)} in its files, no read table in its SKILL.md</li>` : '',
  ].filter(Boolean);
  return html`<article class="pbcard${cls}">
    <div class="pbcard-head"><a class="pbcard-name" href="#/runs/${encodeURIComponent(p.name)}">${pbName(p.name)}</a><span class="count">${plural(p.runs_count, 'run')}</span></div>
    <div class="pbcard-value"><b>${tok(p.new)}</b> new tokens <span class="muted">· ${tok(p.reread)} re-read</span></div>
    ${phaseStrip(p)}${heaviestPhase(p)}
    <div class="pbfacts"><span><b>${dur(p.active_median)}</b> active, median</span><span><b>${dur(p.elapsed_median)}</b> on the clock, median</span><span><b>${p.review_rounds}</b> review ${p.review_rounds === 1 ? 'round' : 'rounds'}</span><span><b>${bytes(p.disk_bytes)}</b> on disk</span></div>
    <div class="pbstates">${Object.entries(p.by_status).map(([st, n]) => pill(st, `${n} ${STATUS[st]?.[2] ?? st}`))}</div>
    ${signals.length ? html`<ul class="pbsignals">${signals}</ul>` : ''}
  </article>`;
}

/** A run's clock and active time on one scale with its estimate and stop limit. */
function runRow(r, name, max) {
  const x = (v) => `${Math.min(100, (100 * (v ?? 0)) / max).toFixed(1)}%`;
  const row = S.snap.subjects.find((s) => s.project === r.project && s.subject === r.subject);
  const state = r.over === 'stop' ? 'bad' : r.over === 'estimate' ? 'warn' : '';
  const word = r.over === 'stop' ? 'past its stop limit' : r.over === 'estimate' ? 'over its estimate' : '';
  const said = [`${dur(r.elapsed_min)} on the clock`, `${dur(r.active_min)} active`, r.estimate_min != null ? `estimate ${dur(r.estimate_min)}` : '', r.stop_at_min != null ? `stop limit ${dur(r.stop_at_min)}` : '', word].filter(Boolean).join(', ');
  return html`<div class="pbrun${state ? ` ${state}` : ''}">
    <div class="pbrun-label"><a href="${href.run(r.id)}"><b>${pbName(name)}</b> ${runNo(r)}</a> <span class="pbrun-task">${cut(subjectTitle(row ?? { subject: r.subject }), 60)}</span> <span class="count">${projName(r.project)}</span></div>
    <div class="pbrun-track" role="img" aria-label="${said}"><div class="pbrun-clock" style="width:${x(r.elapsed_min)}"></div><div class="pbrun-active" style="width:${x(r.active_min)}"></div>${
      r.estimate_min != null ? html`<div class="pbrun-tick est" style="left:${x(r.estimate_min)}" data-tip="Estimate ${dur(r.estimate_min)}"></div>` : ''}${
      r.stop_at_min != null ? html`<div class="pbrun-tick stop" style="left:${x(r.stop_at_min)}" data-tip="Stop limit ${dur(r.stop_at_min)}"></div>` : ''}</div>
    <div class="pbrun-facts"><b>${dur(r.elapsed_min)}</b> <span>${dur(r.active_min)} active</span>${word ? html` <span class="pbrun-word">${word}</span>` : ''}</div>
  </div>`;
}

function runsChart(playbooks) {
  const rows = playbooks.flatMap((p) => p.runs.map((r) => ({ r, name: p.name }))).sort((a, b) => String(b.r.started ?? '').localeCompare(String(a.r.started ?? '')));
  const max = Math.max(1, ...rows.flatMap(({ r }) => [r.elapsed_min, r.active_min, r.estimate_min, r.stop_at_min].map((v) => v ?? 0)));
  const { items, pager } = pageOf('pb-runs', rows, 12);
  return card('Real time against the estimate', html`<div class="legend pb-legend"><span><i class="pbk-clock"></i>on the clock, waits included</span><span><i class="pbk-active"></i>active, from its transcripts</span><span><i class="pbk-est"></i>estimate</span><span><i class="pbk-stop"></i>stop limit</span></div>
    <div class="pbruns">${items.map(({ r, name }) => runRow(r, name, max))}</div>${pager}`, { hint: 'newest first' });
}

/** Where what the tool results brought into the context goes, per playbook. */
function contextChart(playbooks) {
  const rows = playbooks.map((p) => {
    const s = share(p);
    if (!s.total) return html`<div class="pbctx"><div class="pbctx-name">${pbName(p.name)}</div><div class="muted">No file read recorded: its transcripts are gone.</div></div>`;
    const said = ORDER.map((k) => `${s.of(k)} % ${CLASS[k][0]}`).join(', ');
    return html`<div class="pbctx"><div class="pbctx-name">${pbName(p.name)}</div>
      <div class="pbstrip" role="img" aria-label="${pbName(p.name)}: ${said}">${ORDER.map((k) => (p.artifacts[k].reread_est ? html`<span style="width:${s.of(k)}%;background:${CLASS[k][1]}" data-tip="${CLASS[k][0]}: ${s.of(k)} %\n${tok(p.artifacts[k].reread_est)} re-read, ${plural(p.artifacts[k].reads, 'read')}"></span>` : ''))}</div>
      <div class="pbctx-says"><b>${s.of('references', 'contract', 'skill')} %</b> playbook files · <b>${s.of('records')} %</b> run records</div></div>`;
  });
  return card('Where the context goes', html`<div class="legend pb-legend">${ORDER.map((k) => html`<span title="${CLASS[k][2]}"><i style="background:${CLASS[k][1]}"></i>${CLASS[k][0]}</span>`)}</div><div class="pbctxs">${rows}</div>
    <p class="say muted note">Of what tool results kept in the context: their size (characters ÷ 4) times the calls that re-read them until a compaction, in estimates. Messages and model output are not in it.</p>`, { hint: 'by re-read tokens' });
}

function filesCard(files) {
  return card('Heaviest playbook files', files.length
    ? hbars(files.map((f) => ({ label: f.file, value: f.reread_est, tip: `${tok(f.tokens_est)} tokens, read ${plural(f.reads, 'time')}: what those reads cost in re-read tokens` })))
    : empty('No playbook file read recorded.'), { hint: 're-read tokens, estimated' });
}

function phasesCards(p) {
  const bars = (key, fmt) => hbars(p.phases.map((x) => ({ label: x.title, value: x[key], tip: `${x.key} · ${plural(x.calls, 'call')} · ${tok(x.reread)} re-read` })), { fmt });
  return html`<div class="grid g-2">${card('Tokens by phase', bars('new', tok), { hint: 'new tokens' })}${card('Active time by phase', bars('active_min', dur), { hint: 'from its transcripts' })}</div>`;
}

function neverCard(list) {
  return list.length ? card('No run recorded', html`<div class="pbnever">${list.map((p) => html`<span class="pbnever-item"><b>${pbName(p.name)}</b> ${tok(p.files_tokens)} in ${plural(p.files, 'file')}${p.declares_reads ? '' : html` <span class="muted">· no read table</span>`}</span>`)}</div>`, { hint: 'what their files weigh when they run' }) : '';
}

function notes(data) {
  const c = data.coverage ?? {};
  const parts = ['Here each message counts once, on the run open at that moment; the lists count a session whole on every run it touched, so a run reads higher there', c.missing ? `${c.missing} of ${c.sessions} linked sessions ${c.missing === 1 ? 'has' : 'have'} no transcript: ${c.missing === 1 ? 'its' : 'their'} tokens are not here` : '', data.outside?.new ? `${tok(data.outside.new)} new tokens of these sessions fell outside every run` : ''].filter(Boolean);
  return parts.length ? html`<div class="hint pbnotes">${parts.join(' · ')}.</div>` : '';
}

/** The board over the answer of GET /api/playbooks; `playbook`: only that one, with its phases. Empty when nothing ran. */
export function playbooksBoard(data, playbook) {
  if (data?.error) return html`<div class="notice">${data.error}</div>`;
  const all = data?.playbooks ?? [];
  if (playbook) {
    const p = all.find((x) => x.name === playbook);
    if (!p) return empty(`No usage recorded for ${playbook}.`);
    return html`<div class="pbcards one">${pbCard(p)}</div>${phasesCards(p)}${runsChart([p])}<div class="grid g-2">${contextChart([p])}${filesCard(p.files ?? [])}</div>${notes(data)}`;
  }
  if (!all.length && !data?.never_run?.length) return '';
  return html`<div class="pbcards">${all.map(pbCard)}</div>${all.length ? html`${runsChart(all)}<div class="grid g-2">${contextChart(all)}${filesCard(data.files ?? [])}</div>` : ''}${neverCard(data.never_run ?? [])}${notes(data)}`;
}

// product-html renderer: the model of parse.mjs to one self-contained HTML string per page (CSS and JS inline, icons inline,
// no URL fetched). Pure: the same model and meta give the same bytes. Cell text is escaped and never altered: a rule's
// sentence is cut into spans whose text, joined, is the original sentence (the cut-away glue is hidden by CSS, not removed).
import fs from 'node:fs';
import path from 'node:path';
import { esc, ICONS } from '../prd/build.mjs';

export const RENDERER_VERSION = '0.1.0';
const HERE = import.meta.dirname;
export const CSS = fs.readFileSync(path.join(HERE, 'page.css'), 'utf8');
export const JS = fs.readFileSync(path.join(HERE, 'page.js'), 'utf8');
const PHASES = ['skeleton', 'next', 'later'];

const icon = (name) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ICONS.dot}</svg>`;
const jsonSafe = (v) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const tick = '<span class="tick">`</span>';
// Escaped text, backtick spans as <code> (the backticks stay in the text, hidden), in a command when `cmd`.
const inline = (s, cmd = false) => esc(s).replace(/`([^`]*)`/g, (m, c) => `<code${cmd ? ' class="cmd" tabindex="0" title="Click to copy"' : ''}>${tick}${c}${tick}</code>`);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const fmtTime = (iso) => `${String(iso).slice(0, 10)} ${String(iso).slice(11, 16)} UTC`;
const slugClass = (s) => (String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'unknown');
const isAssumed = (r) => /\bassumed\b/i.test(r.evidence);
const phaseChip = (r) => `<span class="chip p-${r.phase || 'unknown'}">${esc(r.phase || r.phaseRaw || 'no phase')}</span>`;
const days = (a, b) => Math.floor((Date.parse(b) - Date.parse(a)) / 86400000);

function evidenceHtml(text) {
  if (!text.trim()) return '';
  const m = /^narration:\s*(.*)$/i.exec(text);
  if (m) return `<span class="ev narr"><i>narration</i> ${inline(m[1])}</span>`;
  const html = inline(text).replace(/\bassumed\b/g, '<span class="amb">assumed</span>');
  return `<span class="ev${isAssumed({ evidence: text }) ? ' is-assumed' : ''}">${html}</span>`;
}

const stamp = (status) => `<span class="stamp s-${slugClass(status)}">${esc((status || 'unknown').replace(/-/g, ' '))}</span>`;
const mix = (reqs) => {
  const n = Object.fromEntries(PHASES.map((p) => [p, reqs.filter((r) => r.phase === p).length]));
  return `<span class="pbar" aria-hidden="true">${PHASES.map((p) => `<i class="p-${p}" style="flex:${n[p]}"></i>`).join('')}</span>`;
};

function provenance(meta) {
  const where = meta.commit
    ? ` at <code>${esc(meta.commit)}</code>${meta.dirty ? ` (${plural(meta.dirty, 'file')} with uncommitted changes)` : ''}`
    : ' (no git)';
  return `<p class="prov" data-generated="${esc(meta.generated)}">Generated ${fmtTime(meta.generated)} from <code>docs/product</code>${where} · renderer ${esc(meta.version)} · a snapshot: the Markdown is the source · refresh with <code>/product-html refresh</code><span data-age></span></p>`;
}

function shell({ title, kind, id, meta, rail, body }) {
  const tag = `v=1;kind=${kind}${id ? `;prd=${id}` : ''};digest=${meta.digest};generated=${meta.generated};commit=${meta.commit || 'none'}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="product-html" content="${esc(tag)}">
<title>${esc(title)}</title>
<style>
${CSS}</style>
</head>
<body>
<a class="skip" href="#main">Skip to the content</a>
<div class="topbar"><a class="back" href="index.html">${icon('layers')} All PRDs</a><span class="grow"></span><button type="button" class="iconbtn" data-keys aria-label="Keyboard shortcuts">?</button><button type="button" class="iconbtn" data-theme-toggle aria-label="Switch between light and dark">${icon('diamond')}</button></div>
<div class="shell">
${rail}
<main id="main">
${body}
</main>
</div>
<dialog id="keys" aria-label="Keyboard shortcuts"><h2>Keyboard</h2><dl><dt><kbd>/</kbd></dt><dd>search</dd><dt><kbd>Esc</kbd></dt><dd>clear the search, close this</dd><dt><kbd>j</kbd> <kbd>k</kbd></dt><dd>next, previous rule</dd><dt><kbd>Enter</kbd></dt><dd>open or close the focused details</dd><dt><kbd>?</kbd></dt><dd>this list</dd></dl><form method="dialog"><button>Close</button></form></dialog>
<script type="application/json" id="sources">${jsonSafe(meta.sources || [])}</script>
<script>
${JS}</script>
</body>
</html>
`;
}

const prdHref = (model, id) => { const p = model.prds.find((x) => x.id === id); return p ? p.page : ''; };
const withPrdLinks = (model, html) => html.replace(/\bPRD-\d{3}\b/g, (id) => { const h = prdHref(model, id); return h ? `<a href="${esc(h)}">${id}</a>` : id; });

// ---------- a PRD page ----------

function ruleRow(r, prd) {
  const qs = r.questions.map((n) => prd.questions.find((q) => q.n === n)).filter(Boolean);
  const assumed = isAssumed(r);
  const attrs = [
    `class="rule k-${r.ears.kind}${r.retired ? ' retired' : ''}${r.bad ? ' bad' : ''}"`,
    r.anchor ? `id="${esc(r.anchor)}"` : '',
    `data-req="${esc(r.id)}"`, `data-step="${r.step ?? ''}"`, `data-phase="${r.phase}"`,
    assumed ? 'data-assumed="1"' : '', qs.length ? 'data-q="1"' : '', 'tabindex="-1"',
  ].filter(Boolean).join(' ');
  const e = r.ears;
  const ears = e.kind === 'plain'
    ? `<p class="plain">${inline(e.text)}</p>`
    : `<p class="ears k-${e.kind}">${e.kind === 'always' ? '' : `<span class="kw lead">${esc(e.lead)}</span><span class="trig">${inline(e.trigger)}</span><span class="glue">${esc(e.glue)}</span>`}<span class="subj">${inline(e.subject)}</span><span class="kw sep">${esc(e.sep)}</span><span class="resp">${inline(e.response)}</span></p>`;
  const verify = r.acceptance.length
    ? `<details class="verify"><summary>How to verify</summary><ol class="gwt">${r.acceptance.map((a) => {
      if (a.kind === 'test') return `<li><span class="tchip">test</span> ${inline(a.test, true)}</li>`;
      if (a.kind === 'gwt') return `<li>${[['Given', a.given], ['When', a.when], ['Then', a.then]].filter(([, t]) => t).map(([k, t]) => `<span class="gk">${k}</span> ${inline(t, true)}`).join(' ')}</li>`;
      return `<li class="loose">${inline(a.raw, true)}</li>`;
    }).join('')}</ol></details>`
    : '';
  const flags = qs.map((q) => `<a class="qflag" href="#Q${esc(q.n)}"><b>Q${esc(q.n)}</b> until answered: ${inline(q.default)}</a>`).join('');
  const raw = r.bad
    ? `<p class="badrow">${icon('stop')} could not read this row cleanly</p><details class="raw"><summary>The raw line (${esc(r.file)}:${r.line})</summary><pre>${esc(r.raw)}</pre></details>`
    : '';
  return `<article ${attrs}>
<a class="rid" href="#${esc(r.anchor)}" aria-label="Link to ${esc(r.id)}">${esc(r.id || 'no id')}</a><span class="mk" aria-hidden="true"></span>
<div class="rbody">
<div class="rmeta">${phaseChip(r)}${r.retired ? `<span class="chip retired-chip">retired${r.retiredDate ? ` ${esc(r.retiredDate)}` : ''}</span>` : ''}${evidenceHtml(r.evidence)}${flags}<button type="button" class="copylink" data-copy-link="${esc(r.anchor)}" aria-label="Copy link to ${esc(r.id)}">${icon('file')}</button></div>
${ears}
${verify}${raw}
</div>
</article>`;
}

const spine = (rows, prd) => {
  const ordered = [...rows.filter((r) => r.ears.kind !== 'always'), ...rows.filter((r) => r.ears.kind === 'always')];
  return `<div class="spine">${ordered.map((r) => ruleRow(r, prd)).join('\n')}</div>`;
};

function journeyLine(prd) {
  const steps = prd.steps;
  if (!steps.length) return '';
  const split = steps.some((s) => s.file);
  const items = steps.map((s) => {
    const qn = new Set(prd.questions.filter((q) => q.reqs.some((id) => s.reqs.some((r) => r.id === id))).map((q) => q.n)).size;
    const counts = split ? `<span class="scount">${s.missing ? 'file missing' : `${plural(s.reqs.length, 'rule')} · ${plural(qn, 'question')}`}</span>${mix(s.reqs)}` : '';
    const href = !split ? '#rules-unsplit' : s.file && !s.missing ? `#step-${s.n}` : '#journey';
    return `<li><a class="station" href="${href}" data-step="${s.n}"><span class="dot">${s.n}</span><span class="sname">${esc(s.name)}</span>${counts}</a></li>`;
  });
  return `<section id="journey"><h2>Journey</h2><ol class="journey">${items.join('')}</ol>${steps.filter((s) => s.missing).map((s) => `<div class="warncard" role="note">${icon('stop')} <span>The step file <code>${esc(s.file)}</code> is named in the context map but was not found. Its rules are not shown.</span></div>`).join('')}</section>`;
}

function stepSection(s, prd) {
  if (s.missing || !s.file) return '';
  return `<section class="step" id="step-${s.n}" data-step="${s.n}" aria-labelledby="h-step-${s.n}"><h2 id="h-step-${s.n}"><span class="n">${s.n}</span> ${esc(s.name)}</h2>${s.scenario ? `<blockquote class="scenario">${inline(s.scenario)}</blockquote>` : ''}${s.reqs.length ? spine(s.reqs, prd) : '<p class="muted">No rules in this step file.</p>'}</section>`;
}

function questionCards(prd, now) {
  if (!prd.questions.length) return '';
  const all = prd.all;
  const cards = prd.questions.map((q) => {
    const overdue = /^\d{4}-\d{2}-\d{2}/.test(q.due) && Date.parse(q.due) < Date.parse(now.slice(0, 10));
    const chips = q.reqs.map((id) => { const r = all.find((x) => x.id === id); return r ? `<a class="rchip" href="#${esc(r.anchor)}">${esc(id)}</a>` : `<span class="rchip gone" title="not found in this PRD">${esc(id)}</span>`; }).join(' ');
    return `<article class="question${q.blocksSkeleton ? ' skel' : ''}" id="Q${esc(q.n)}" data-q="${esc(q.n)}">
<header><span class="qid">Q${esc(q.n)}</span><h3>${inline(q.question)}</h3></header>
<p class="qdefault"><b>Until answered:</b> ${inline(q.default)}</p>
<p class="qmeta">${q.owner ? `Owner ${esc(q.owner)}` : ''}${q.due ? ` · due ${esc(q.due)}` : ''}${overdue ? ' <span class="chip overdue">overdue</span>' : ''}${q.blocksSkeleton ? ' <span class="chip blocks">blocks the skeleton</span>' : ''}</p>
${chips ? `<p class="qrules">Rules: ${chips}</p>` : ''}
</article>`;
  });
  return `<section id="questions"><h2>Open questions</h2><div class="questions">${cards.join('\n')}</div></section>`;
}

function plainTable(t) {
  return `<div class="warncard" role="note">${icon('stop')} <span>This table has no ID column, so it is shown as written (${esc(t.file)}:${t.line}).</span></div><table class="plain-table"><thead><tr>${t.header.map((h) => `<th>${inline(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.cells.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

function genericBlocks(model, bl) {
  return bl.map((b) => {
    if (b.type === 'p') return `<p>${withPrdLinks(model, inline(b.text))}</p>`;
    if (b.type === 'ul' || b.type === 'ol') return `<${b.type}>${b.items.map((i) => `<li>${withPrdLinks(model, inline(i))}</li>`).join('')}</${b.type}>`;
    return `<table class="plain-table"><thead><tr>${b.table.header.map((h) => `<th>${inline(h)}</th>`).join('')}</tr></thead><tbody>${b.table.rows.map((r) => `<tr>${r.cells.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }).join('');
}

export function renderPrd(model, prd, meta) {
  const product = model.vision ? model.vision.product : 'Product';
  const all = prd.all;
  const assumedN = all.filter(isAssumed).length;
  const reviewed = prd.header.reviewed || '';
  const overdue = /^\d{4}-\d{2}-\d{2}$/.test(reviewed) && days(reviewed, meta.now || meta.generated) > 183;
  const split = prd.steps.some((s) => s.file);
  const counts = PHASES.map((p) => `${p} ${all.filter((r) => r.phase === p).length}`).join(' · ');
  const approver = prd.header.approver || '';
  const brief = `<header class="brief" id="top">
<p class="crumb"><a href="index.html">${esc(product)}</a> / ${esc(prd.id)}</p>
<h1><span class="id">${esc(prd.id)}</span> ${esc(prd.name)}</h1>
${prd.subtitle ? `<p class="sub">${inline(prd.subtitle)}</p>` : ''}
<p class="stamps">${stamp(prd.status)}${overdue ? ' <span class="chip overdue">review overdue</span>' : ''}</p>
<dl class="facts">${prd.header.owner ? `<div><dt>Owner</dt><dd>${esc(prd.header.owner)}</dd></div>` : ''}${approver ? `<div><dt>Approver</dt><dd>${esc(approver)}</dd></div>` : ''}${reviewed ? `<div><dt>Reviewed</dt><dd>${esc(reviewed)}</dd></div>` : ''}<div><dt>TRD</dt><dd>${prd.trd.none ? 'none yet' : `${esc(prd.trd.id)}${prd.trd.status ? ` · ${esc(prd.trd.status)}` : ''}`}</dd></div></dl>
<p class="counts">${plural(all.length, 'rule')} · ${esc(counts)} · ${plural(prd.questions.length, 'open question')} · ${assumedN} assumed</p>
${provenance(meta)}
</header>`;

  const who = prd.users.length ? `<section id="who"><h2>Who</h2><ul class="who">${prd.users.map((u) => `<li><b>${inline(u.who)}</b> ${icon('arrow')} ${inline(u.does)} ${icon('arrow')} <em>${inline(u.gets)}</em></li>`).join('')}</ul></section>` : '';
  const goals = prd.goals.length ? `<section id="goals"><h2>Goals</h2><ul class="goals">${prd.goals.map((g) => `<li><span class="goal">${inline(g.goal)}</span><span class="metric">${inline(g.metric).replace(/(\d[\d.,]*(?:\s?%)?)/g, '<b>$1</b>')}</span></li>`).join('')}</ul></section>` : '';
  const nots = prd.nonGoals.length ? `<section id="nots"><h2>Not doing</h2><dl class="nots">${prd.nonGoals.map((n) => `<div><dt>${inline(n.what)}</dt><dd>${inline(n.why)}</dd></div>`).join('')}</dl></section>` : '';
  const problem = prd.problem ? `<section id="problem"><h2>Problem</h2><p class="lede">${inline(prd.problem)}</p>${prd.evidence ? `<p class="evidence"><b>Evidence</b> ${inline(prd.evidence)}</p>` : ''}</section>` : '';
  const legend = split ? '<p class="legend">Rules run in the order the file lists them: the author\'s order, not proven causality. <span class="lg lg-when"></span> when <span class="lg lg-while"></span> while <span class="lg lg-if"></span> if (exception) <span class="lg lg-where"></span> where <span class="lg lg-always"></span> always (at the foot)</p>' : '';
  const steps = split ? prd.steps.map((s) => stepSection(s, prd)).join('\n') : '';
  const unsplit = prd.reqs.length ? `<section class="step" id="rules-unsplit" data-step=""><h2>${prd.steps.length ? 'Requirements (not split by step)' : 'Requirements'}</h2>${spine(prd.reqs, prd)}</section>` : '';
  const across = prd.across.length ? `<section class="step across" id="across" data-step=""><h2>Across steps</h2><p class="band">Applies at every step</p>${spine(prd.across, prd)}</section>` : '';
  const noId = prd.noId.map(plainTable).join('');
  const decisions = prd.decisions.length ? `<section id="decisions"><h2>Decision log</h2><table class="plain-table"><thead><tr><th>Date</th><th>Decision</th><th>Why</th></tr></thead><tbody>${prd.decisions.map((d) => `<tr><td>${esc(d.date)}</td><td>${withPrdLinks(model, inline(d.decision))}</td><td>${inline(d.why)}</td></tr>`).join('')}</tbody></table></section>` : '';
  const list = (id, title, items) => (items.length ? `<section id="${id}"><h2>${title}</h2><ul>${items.map((i) => `<li>${withPrdLinks(model, inline(i))}</li>`).join('')}</ul></section>` : '');
  const other = prd.other.map((o) => `<section><h2>${esc(o.heading)}</h2>${genericBlocks(model, o.blocks)}</section>`).join('');

  const outline = [
    ['problem', 'Problem', problem], ['who', 'Who', who], ['goals', 'Goals', goals], ['nots', 'Not doing', nots],
    ['journey', 'Journey', prd.steps.length ? 'x' : ''],
  ].filter(([, , present]) => present).map(([id, label]) => `<li><a href="#${id}">${label}</a></li>`)
    .concat(split ? prd.steps.filter((s) => s.file && !s.missing).map((s) => `<li class="sub"><a href="#step-${s.n}">${s.n}. ${esc(s.name)} <span class="num">${s.reqs.length}</span></a></li>`) : [])
    .concat(unsplit ? ['<li><a href="#rules-unsplit">Requirements</a></li>'] : [])
    .concat(across ? [`<li><a href="#across">Across steps <span class="num">${prd.across.length}</span></a></li>`] : [])
    .concat(prd.questions.length ? [`<li><a href="#questions">Open questions <span class="num">${prd.questions.length}</span></a></li>`] : [])
    .concat(prd.decisions.length ? ['<li><a href="#decisions">Decision log</a></li>'] : []);
  const phaseBtns = PHASES.map((p) => `<button type="button" class="fbtn p-${p}" data-filter="phase" data-value="${p}" aria-pressed="false">${p}</button>`).join('');
  const stepBtns = split ? `<fieldset><legend>Step</legend>${prd.steps.filter((s) => s.file && !s.missing).map((s) => `<button type="button" class="fbtn" data-filter="step" data-value="${s.n}" aria-pressed="false">${s.n} ${esc(s.name)}</button>`).join('')}</fieldset>` : '';
  const rail = `<nav class="rail" aria-label="Outline and filters">
<a class="back" href="index.html">${icon('layers')} All PRDs</a>
<ol class="outline">${outline.join('')}</ol>
<details class="filters" id="filters" open><summary>Filter the rules</summary>
<form role="search" aria-label="Filter the rules" onsubmit="return false">
<label class="sr" for="q">Search the rules</label>
<div class="searchbox">${icon('search')}<input id="q" type="search" placeholder="Search rules ( / )" autocomplete="off"></div>
<fieldset><legend>Phase</legend>${phaseBtns}</fieldset>
${stepBtns}
<fieldset><legend>Show only</legend><button type="button" class="fbtn" data-filter="flag" data-value="assumed" aria-pressed="false">assumed</button><button type="button" class="fbtn" data-filter="flag" data-value="question" aria-pressed="false">with open question</button></fieldset>
<p class="count" id="count" aria-live="polite">${all.length} of ${all.length} rules</p>
<button type="button" id="clear" class="linkbtn" hidden>Clear filters</button>
</form></details>
${split ? `<label class="sr" for="stepjump">Jump to a step</label><select id="stepjump" class="stepjump"><option value="">Jump to a step</option>${prd.steps.filter((s) => s.file && !s.missing).map((s) => `<option value="step-${s.n}">${s.n}. ${esc(s.name)}</option>`).join('')}</select>` : ''}
</nav>`;

  const body = `${brief}
${problem}
${who}
${goals}
${nots}
${journeyLine(prd)}
${legend}
${steps}
${unsplit}
${across}
${noId}
<p class="empty" id="empty" hidden>No rule matches these filters. <button type="button" class="linkbtn" data-clear>Clear filters</button></p>
${questionCards(prd, meta.now || meta.generated)}
${decisions}
${list('risks', 'Risks and assumptions', prd.risks)}
${list('deps', 'Dependencies', prd.dependencies)}
${other}`;
  return shell({ title: `${prd.id} ${prd.name} · ${product}`, kind: 'prd', id: prd.id, meta, rail, body });
}

// ---------- the hub ----------

function columnOf(model, prd) {
  const row = model.vision && model.vision.map.find((m) => m.prd === prd.id);
  if (row && row.phase) return row.phase;
  return PHASES.find((p) => prd.all.some((r) => r.phase === p)) || 'skeleton';
}

export function renderHub(model, pages, meta) {
  const v = model.vision;
  const product = v ? v.product : 'Product';
  const cardsOf = (col) => {
    const prds = model.prds.filter((p) => columnOf(model, p) === col).map((p) => {
      const has = pages.has(p.id);
      const trd = p.trd.none ? 'TRD none yet' : `${esc(p.trd.id)}${p.trd.status ? ` ${esc(p.trd.status)}` : ''}`;
      const q = p.questions.length;
      return `<article class="card prd">
<h4><span class="id">${esc(p.id)}</span> ${has ? `<a href="${esc(p.page)}">${esc(p.name)}</a>` : esc(p.name)}</h4>
<p class="stamps">${stamp(p.status)}</p>
<p class="cardfacts">${plural(p.all.length, 'rule')} · ${plural(q, 'open question')} · ${trd}</p>
${mix(p.all)}
${has ? `<p class="open"><a href="${esc(p.page)}">Open ${icon('arrow')}</a></p>` : `<p class="norender">not rendered: <code>/product-html ${esc(p.id)}</code></p>`}
</article>`;
    });
    const planned = (v ? v.map.filter((m) => m.planned && (m.phase || 'later') === col) : []).map((m) => `<article class="card planned"><h4>${esc(m.name)}</h4>${m.scope ? `<p>${inline(m.scope)}</p>` : ''}<p class="cardfacts">planned, no PRD yet${m.note ? ` · ${esc(m.note)}` : ''}</p></article>`);
    return prds.concat(planned).join('\n') || '<p class="muted">Nothing here.</p>';
  };
  const reqIndex = model.prds.flatMap((p) => p.all.filter((r) => r.id).map((r) => ({ id: r.id, text: r.text, prd: p.id, page: pages.has(p.id) ? p.page : '', anchor: r.anchor, step: r.stepName || '', phase: r.phase })));
  const total = model.prds.reduce((n, p) => n + p.all.length, 0);
  const body = `<header class="brief" id="top">
<h1>${esc(product)}</h1>
<p class="stamps">${v ? stamp(v.header.status) : ''}</p>
<p class="counts">${plural(model.prds.length, 'PRD')} · ${plural(total, 'rule')}${v ? ` · reviewed ${esc(v.header.reviewed || 'never')}` : ''}</p>
${provenance(meta)}
<div class="searchbox hubsearch">${icon('search')}<label class="sr" for="hubq">Search every rule</label><input id="hubq" type="search" placeholder="Search every rule ( / )" autocomplete="off"></div>
<ol id="hubres" class="results" hidden></ol>
</header>
${v && v.problem ? `<section id="why"><h2>Why</h2><p class="lede">${inline(v.problem)}</p></section>` : ''}
${v && v.principles.length ? `<section id="principles"><h2>Principles</h2><ol class="principles">${v.principles.map((p) => `<li>${inline(p)}</li>`).join('')}</ol></section>` : ''}
${v && (v.nonGoals.items.length || v.nonGoals.text) ? `<section id="never"><h2>Never</h2>${v.nonGoals.items.length ? `<ul class="never">${v.nonGoals.items.map((i) => `<li>${inline(i)}</li>`).join('')}</ul>` : `<p>${inline(v.nonGoals.text)}</p>`}</section>` : ''}
<section id="map"><h2>Release map</h2><div class="columns">${PHASES.map((c) => `<div class="col" data-col="${c}"><h3 class="p-${c}">${c}</h3>${cardsOf(c)}</div>`).join('')}</div></section>
<script id="reqs" type="application/json">${jsonSafe(reqIndex)}</script>`;
  const rail = `<nav class="rail" aria-label="Outline"><ol class="outline"><li><a href="#why">Why</a></li><li><a href="#principles">Principles</a></li><li><a href="#never">Never</a></li><li><a href="#map">Release map</a></li></ol></nav>`;
  return shell({ title: `${product} · product documents`, kind: 'hub', id: '', meta, rail, body });
}

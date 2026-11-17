#!/usr/bin/env node
// prd build: render the playbook PRDs (docs/prd/, Markdown, canonical) to a static HTML site with one layout for
// every PRD (docs/standards/playbook-prd.md, "The site"). The site is generated: never edited, never committed; its
// default folder is local/prd-site/, which git ignores. No dependencies; the Markdown subset is the one the standard
// names (headings, paragraphs, lists, tables, fences, quotes, inline code, emphasis, links).
// Special tables, recognised by their header row:
//   | ID | Rule | Why | Implemented in |      rule cards (anchors, collected for the all-rules page)
//   | Gate | Type | Passes when | On fail |  gate cards with a badge per type (human, evidence, check)
//   | Phase | ... | Gate | ... |              the flow strip of a playbook overview
// Checks (also run by --check, which writes nothing): unique rule IDs, no empty cell in a rule row, every PRD rule
// reference resolves, every relative link resolves.
//   node tools/prd/build.mjs [--src docs/prd] [--out local/prd-site] [--check]
// Exit 0 clean, 1 check errors (the site is still written without --check), 2 usage.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PRD_ID = /\b(?:RUN|BUG|FEAT|REV|FB|DOC)-[A-Z0-9]+-\d{2}\b/g;
const OWNER_ID = /\[?\b(R-[A-Z]+-\d{2})\b\]?/g;
const GATE_TYPES = ['human', 'evidence', 'check'];
const MARKER = '.prd-site';

// Icons: 24×24 stroke paths, drawn inline so the site works offline.
export const ICONS = {
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  flask: '<path d="M9 3h6M10 3v6l-5.5 9.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/><path d="M7.5 15h9"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-.5-.5-2.5z"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  send: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/>',
  flag: '<path d="M5 22V4"/><path d="M5 4h12l-2 4 2 4H5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  stop: '<path d="M8 3h8l5 5v8l-5 5H8l-5-5V8z"/><path d="M9 9l6 6M15 9l-6 6"/>',
  loop: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/>',
  file: '<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4M9 13h6M9 17h6"/>',
  bug: '<rect x="7" y="7" width="10" height="13" rx="5"/><path d="M12 7V4M3 13h4M17 13h4M4 19l3-2M20 19l-3-2M5 7l3 2M19 7l-3 2"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 17l.7 1.8 1.8.7-1.8.7L19 22l-.7-1.8-1.8-.7 1.8-.7z"/>',
  message: '<path d="M21 12a8 8 0 0 1-12 7l-6 2 2-5.5A8 8 0 1 1 21 12z"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M9 7h7"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  arrow: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  dot: '<circle cx="12" cy="12" r="3.5"/>',
  diamond: '<path d="M12 2.5 21.5 12 12 21.5 2.5 12z"/>',
};
const icon = (name) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ICONS.dot}</svg>`;
const ICON_RULES = [
  [/\bstart|intake|scope\b/i, 'play'], [/reproduc/i, 'flask'], [/diagnos|triage|\bfind|investigat/i, 'search'],
  [/\bmap\b|plan|shape|go-ahead/i, 'map'], [/\bfix|build|implement/i, 'wrench'], [/review|refute/i, 'eye'],
  [/verif|proof|prove/i, 'check'], [/ship|outward|post|push|replies/i, 'send'], [/finish|close|\bdone/i, 'flag'],
  [/handoff|hand over/i, 'user'], [/audit|\bcheck/i, 'shield'], [/\btest|spec|regression/i, 'flask'],
  [/choose|weigh|option|candidate/i, 'map'], [/record|report|lesson|note/i, 'file'], [/render|body|comment|ticket/i, 'message'],
  [/stop|process|remove/i, 'stop'], [/attribut|cause/i, 'search'], [/answer|owner|sheet/i, 'user'], [/branch|cut|commit/i, 'wrench'],
];
const iconFor = (text) => (ICON_RULES.find(([re]) => re.test(text)) || [null, 'dot'])[1];
const GROUP_ICONS = [[/bug/, 'bug'], [/feature/, 'sparkle'], [/review/, 'eye'], [/feedback/, 'message'], [/audit/, 'book'], [/shared/, 'layers']];
const groupIcon = (g) => (GROUP_ICONS.find(([re]) => re.test(g)) || [null, 'file'])[1];
const GATE_LABEL = { human: 'Owner decides', evidence: 'Evidence gate', check: 'Check gate', other: 'Gate' };

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = (s) => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');
const plain = (s) => s.replace(/`([^`]*)`/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim();
const hasScheme = (url) => /^[a-z][a-z0-9+.-]*:/i.test(url);
const SAFE_SCHEME = /^(https?|mailto):/i;
const isExternal = (url) => hasScheme(url) || url.startsWith('#') || url.startsWith('/');
const gateType = (s) => GATE_TYPES.find((t) => s.toLowerCase().includes(t)) || 'other';

export function parseOwnerRules(text) {
  const map = new Map();
  for (const line of String(text).split(/\r?\n/)) {
    const m = line.match(/^(?:[-*]\s+)?\**(R-[A-Z]+-\d{2})\**:\s*(.+)$/);
    if (m && !map.has(m[1])) map.set(m[1], m[2].trim());
  }
  return map;
}

// ---------- inline ----------

function linkHref(url, ctx, links) {
  if (isExternal(url)) return url;
  const [p, hash] = url.split('#');
  links.push(p);
  if (ctx.resolveLink) return ctx.resolveLink(p) + (hash ? `#${hash}` : '');
  return (p.endsWith('.md') ? p.slice(0, -3) + '.html' : p) + (hash ? `#${hash}` : '');
}

function ruleHref(id, ctx) {
  const target = ctx.ruleIndex.get(id);
  if (!ctx.pageHref) return `${target}#${id}`;
  if (target === ctx.pageHref) return `#${id}`;
  return `${path.posix.relative(path.posix.dirname(ctx.pageHref), target)}#${id}`;
}

// Rule references in text that is rendered without links (a heading, a link label, a phase-map step) are still
// collected, so --check validates them.
function collectRefs(text, ctx, acc) {
  for (const m of String(text).matchAll(ctx.prdId || PRD_ID)) acc.refs.push(m[0]);
}

// `tokens` is shared with a nested call (a link label), so placeholders made by the outer call resolve.
function inline(text, ctx, acc, tokens = []) {
  const keep = (html) => `\u0001${tokens.push(html) - 1}\u0001`;
  let s = String(text).replace(/`([^`]+)`/g, (_, c) => keep(`<code>${esc(c)}</code>`));
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
    if (hasScheme(url) && !SAFE_SCHEME.test(url)) {
      acc.problems.push(`unsafe link scheme in "${url}": only http, https and mailto become links`);
      return keep(inline(label, { ...ctx, noRefs: true }, acc, tokens));
    }
    return keep(`<a href="${esc(linkHref(url, ctx, acc.links))}">${inline(label, { ...ctx, noRefs: true }, acc, tokens)}</a>`);
  });
  s = esc(s);
  if (ctx.noRefs) collectRefs(s, ctx, acc);
  else {
    s = s.replace(ctx.prdId || PRD_ID, (id) => {
      acc.refs.push(id);
      if (ctx.ruleIndex && ctx.ruleIndex.has(id)) return keep(`<a class="rule-ref" href="${esc(ruleHref(id, ctx))}">${id}</a>`);
      return keep(`<span class="rule-ref">${id}</span>`);
    });
  }
  s = s.replace(OWNER_ID, (_, id) => {
    const t = ctx.ownerRules && ctx.ownerRules.get(id);
    return keep(t ? `<abbr class="owner-rule" title="${esc(t)}">${id}</abbr>` : `<abbr class="owner-rule">${id}</abbr>`);
  });
  s = s.replace(/\*\*(?=\S)(.+?)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[\s(])\*(?=\S)([^*\n]+?)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>');
  const restore = (str) => str.replace(/\u0001(\d+)\u0001/g, (_, n) => restore(tokens[Number(n)]));
  return restore(s);
}

// ---------- blocks ----------

// Splits a table row on "|", except an escaped "\|" and a "|" inside a code span.
export const splitRow = (line) => {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  const cells = [];
  let cur = '';
  let code = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\\' && s[i + 1] === '|') { cur += '|'; i++; continue; }
    if (ch === '`') code = !code;
    if (ch === '|' && !code) { cells.push(cur.trim()); cur = ''; continue; }
    cur += ch;
  }
  cells.push(cur.trim());
  return cells;
};
export const isTableSep = (line) => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(line || '');
const LIST_RE = /^(\s*)([-*]|\d+\.)\s+(.*)$/;

function renderTable(header, rows, ctx, acc) {
  const h = header.map((c) => plain(c).toLowerCase());
  for (const r of rows) {
    if (r.length > header.length) acc.problems.push(`${plain(r[0] || '') || '(row)'}: ${r.length} cells, the header has ${header.length}`);
  }
  if (h[0] === 'id' && h[1] === 'rule' && h[2] === 'why' && (h[3] || '').startsWith('implemented')) {
    let out = '<div class="rules">';
    for (const r of rows) {
      const id = plain(r[0] || '');
      const cells = [r[1], r[2], r[3]].map((c) => (c || '').trim());
      ['rule', 'why', 'implemented in'].forEach((name, i) => {
        if (!cells[i]) acc.problems.push(`${id || '(no ID)'}: empty cell "${name}"`);
      });
      if (!id) acc.problems.push('rule row without an ID: empty cell "ID"');
      acc.rules.push({ id, rule: cells[0], why: cells[1], impl: cells[2] });
      out += `<article class="rule" id="${esc(id)}"><header><a class="rid" href="#${esc(id)}">${esc(id)}</a>`
        + `<span class="impl" title="Implemented in">${inline(cells[2], ctx, acc)}</span></header>`
        + `<p class="rule-text">${inline(cells[0], ctx, acc)}</p>`
        + `<p class="why"><span class="why-label">Why</span> ${inline(cells[1], ctx, acc)}</p></article>`;
    }
    return out + '</div>';
  }
  if (h[0] === 'gate' && h[1] === 'type') {
    let out = '<div class="gates">';
    for (const r of rows) {
      const id = plain(r[0] || '');
      const type = gateType(r[1] || '');
      acc.gates.push({ id, type });
      out += `<article class="gate gate-${type}" id="gate-${esc(id.replace(/\s+/g, '-'))}"><header><span class="gate-mark">${icon(type === 'human' ? 'user' : 'shield')}</span>`
        + `<div class="gate-title"><span class="gid">${esc(id)}</span><span class="gate-kind">${GATE_LABEL[type]}</span></div>`
        + `<span class="badge badge-${type}">${esc(plain(r[1] || ''))}</span></header><dl>`;
      for (let i = 2; i < header.length; i++) {
        const name = plain(header[i]).toLowerCase();
        const cls = name.startsWith('pass') ? 'pass' : name.startsWith('on fail') ? 'fail' : name.includes('choice') ? 'choices' : 'other';
        const mark = cls === 'pass' ? icon('check') : cls === 'fail' ? icon('loop') : cls === 'choices' ? icon('user') : '';
        const body = cls === 'choices'
          ? `<div class="chips">${(r[i] || '').split(/\s+·\s+/).filter(Boolean).map((c) => `<span class="chip">${inline(c.trim(), ctx, acc)}</span>`).join('')}</div>`
          : inline(r[i] || '', ctx, acc);
        out += `<div class="gate-row gate-${cls}"><dt>${mark}${esc(plain(header[i]))}</dt><dd>${body}</dd></div>`;
      }
      out += '</dl></article>';
    }
    return out + '</div>';
  }
  if (h[0] === 'case' && h[1] === 'what happens') {
    let out = '<div class="cases">';
    for (const r of rows) {
      out += `<article class="case"><div class="if"><span class="tag">If</span><p>${inline(r[0] || '', ctx, acc)}</p></div>`
        + `<div class="then"><span class="tag">Then</span><p>${inline(r[1] || '', ctx, acc)}</p></div>`
        + `<div class="refs">${inline(r[2] || '', ctx, acc)}</div></article>`;
    }
    return out + '</div>';
  }
  if (h[0].includes('ask') && (h[1] === 'playbook' || h[1] === 'goes to')) {
    let out = '<div class="routes">';
    for (const r of rows) {
      out += `<article class="route"><div class="ask">${icon('message')}<p>${inline(r[0] || '', ctx, acc)}</p></div>`
        + `<div class="to">${icon('arrow')}<span>${inline(r[1] || '', ctx, acc)}</span></div>`
        + (r[2] ? `<div class="aside"><span class="tag">${esc(plain(header[2]))}</span> ${inline(r[2], ctx, acc)}</div>` : '') + '</article>';
    }
    return out + '</div>';
  }
  if (h[0] === 'file' && (h[1] || '').startsWith('load when')) {
    let out = '<div class="file-cards">';
    for (const r of rows) out += `<article class="file-card">${icon('file')}<div><strong>${inline(r[0] || '', ctx, acc)}</strong><p>${inline(r[1] || '', ctx, acc)}</p></div></article>`;
    return out + '</div>';
  }
  if (h[0] === 'playbook' && h.includes('prd')) {
    let out = '<div class="playbook-cards">';
    for (const r of rows) {
      const name = plain(r[0] || '');
      out += `<article class="playbook-card"><span class="pb-icon">${icon(groupIcon(name))}</span><div><strong>${esc(name)}</strong>`
        + `<span class="muted">${r.slice(1).map((c) => inline(c || '', ctx, acc)).join(' · ')}</span></div></article>`;
    }
    return out + '</div>';
  }
  if (h[0] === 'message or sheet') {
    let out = '<ol class="touchpoints">';
    for (const r of rows) {
      const decides = plain(r[2] || '');
      const owner = decides && !/^nothing/i.test(decides);
      out += `<li class="${owner ? 'tp-owner' : 'tp-info'}"><span class="tp-dot">${icon(owner ? 'user' : 'dot')}</span><div><strong>${inline(r[0] || '', ctx, acc)}</strong>`
        + `<span class="muted"> · ${inline(r[1] || '', ctx, acc)}</span><p>${inline(r[2] || '', ctx, acc)}</p>`
        + (r[3] ? `<span class="tp-src">${inline(r[3], ctx, acc)}</span>` : '') + '</div></li>';
    }
    return out + '</ol>';
  }
  if (h[0] === 'exit' && h[1] === 'trigger') {
    let out = '<div class="exits">';
    for (const r of rows) {
      out += `<article class="exit"><header>${icon('stop')}${inline(r[0] || '', ctx, acc)}</header>`
        + `<p><span class="tag">When</span> ${inline(r[1] || '', ctx, acc)}</p><p><span class="tag">Then</span> ${inline(r[2] || '', ctx, acc)}</p></article>`;
    }
    return out + '</div>';
  }
  if (h[0] === 'phase' && h.includes('gate')) {
    const gi = h.indexOf('gate');
    let out = '<ol class="flow">';
    for (const r of rows) {
      const rowLinks = r.flatMap((c) => [...(c || '').matchAll(/\[[^\]]+\]\(([^)\s]+)\)/g)]);
      const link = rowLinks[0];
      if (rowLinks.length > 1) acc.problems.push(`phase row "${plain(r[0] || '')}": more than one link; only the first makes the step a link`);
      for (const extra of rowLinks.slice(1)) linkHref(extra[1], ctx, acc.links);
      const badges = (r[gi] || '').split(/\s*[,/;]\s*/).map((g) => g.trim()).filter((g) => g && !/^(none|-|—)$/i.test(g))
        .map((g) => {
          const m = g.match(/^(.+?)\s*\(([^)]+)\)$/);
          return `<span class="badge badge-${gateType(m ? m[2] : g)}">${esc(plain(m ? m[1] : g))}</span>`;
        }).join('');
      const others = r.map((c, i) => (i === 0 || i === gi || /\]\(/.test(c || '') ? '' : c || '')).filter(Boolean);
      const body = `<span class="step-icon">${icon(iconFor(plain(r[0] || '')))}</span>`
        + `<span class="phase">${inline(plain(r[0] || ''), { ...ctx, noRefs: true }, acc)}</span>`
        + others.map((c) => `<span class="produces">${inline(plain(c), { ...ctx, noRefs: true }, acc)}</span>`).join('')
        + (badges ? `<span class="gates-row">${badges}</span>` : '');
      out += link ? `<li><a class="step" href="${esc(linkHref(link[1], ctx, acc.links))}">${body}</a></li>` : `<li><div class="step">${body}</div></li>`;
    }
    return out + '</ol>';
  }
  let out = '<div class="table-wrap"><table><thead><tr>' + header.map((c) => `<th>${inline(c, ctx, acc)}</th>`).join('') + '</tr></thead><tbody>';
  for (const r of rows) out += '<tr>' + header.map((_, i) => `<td>${inline(r[i] || '', ctx, acc)}</td>`).join('') + '</tr>';
  return out + '</tbody></table></div>';
}

const FLOW_KINDS = ['start', 'end', 'step', 'check', 'owner', 'stop', 'loop', 'note'];
const FLOW_ICON = { start: 'play', end: 'flag', check: 'shield', owner: 'user', stop: 'stop', loop: 'loop', note: 'dot' };
const FLOW_LABEL = { check: 'Evidence check', owner: 'Owner decides', stop: 'Stops here', loop: 'Goes back' };
const FLOW_PASS = { check: 'pass', owner: 'answered' };

// A ```flow block: one node per line, "<kind>: <title> | <detail> | <label of the arrow below>"; an indented line
// "<label> -> <kind>: <title> | <detail>" is a side branch of the node above it.
function renderFlow(lines, ctx, acc) {
  const rows = [];
  lines.forEach((raw, i) => {
    if (!raw.trim()) return;
    const n = i + 1;
    const branch = /^\s/.test(raw);
    let s = raw.trim();
    let label = '';
    if (branch) {
      const bm = s.match(/^(.+?)\s*->\s*(.*)$/);
      if (bm) { label = bm[1]; s = bm[2]; }
    }
    const m = s.match(/^([a-z]+):\s*(.*)$/);
    if (!m) { acc.problems.push(`flow line ${n}: expected "<kind>: <title>"`); return; }
    if (!FLOW_KINDS.includes(m[1])) { acc.problems.push(`flow line ${n}: unknown kind "${m[1]}"`); return; }
    const [title = '', detail = '', pass = ''] = m[2].split('|').map((x) => x.trim());
    const node = { kind: m[1], title, detail, pass };
    if (branch) {
      if (!rows.length) { acc.problems.push(`flow line ${n}: branch before any node`); return; }
      rows[rows.length - 1].branches.push({ label, node });
    } else rows.push({ node, branches: [] });
  });
  const nodeHtml = ({ kind, title, detail }) => `<div class="fc-node fc-${kind}"><span class="fc-icon">${icon(FLOW_ICON[kind] || iconFor(title))}</span>`
    + `<div class="fc-text">${FLOW_LABEL[kind] ? `<em class="fc-kind">${FLOW_LABEL[kind]}</em>` : ''}<strong>${inline(title, ctx, acc)}</strong>`
    + `${detail ? `<span>${inline(detail, ctx, acc)}</span>` : ''}</div></div>`;
  let out = '<figure class="flowchart"><ol class="fc">';
  rows.forEach((r, i) => {
    if (i > 0) {
      const prev = rows[i - 1].node;
      const lab = prev.pass || FLOW_PASS[prev.kind] || '';
      out += `<li class="fc-arrow">${lab ? `<span class="fc-alabel">${esc(lab)}</span>` : ''}</li>`;
    }
    out += `<li class="fc-row${r.branches.length ? ' has-side' : ''}"><div class="fc-main">${nodeHtml(r.node)}</div><div class="fc-side">`
      + r.branches.map((b) => `<div class="fc-branch"><span class="fc-blabel">${esc(b.label)}</span>${nodeHtml(b.node)}</div>`).join('')
      + '</div></li>';
  });
  return `${out}</ol></figure>`;
}

function renderList(items, ctx, acc) {
  const io = items.length >= 2 && items.every((it) => it.indent === items[0].indent && /^\*\*(In|Out)\*\*:/.test(it.text));
  if (io) {
    const part = (kind) => items.filter((it) => it.text.startsWith(`**${kind}**`)).map((it) => inline(it.text.replace(/^\*\*\w+\*\*:\s*/, ''), ctx, acc)).join(' ');
    return `<div class="io"><div class="io-in"><span class="tag">In</span><p>${part('In')}</p></div><div class="io-arrow">${icon('arrow')}</div>`
      + `<div class="io-core"><span class="io-icon">${icon(iconFor(acc.pageTitle || ''))}</span><strong>${esc(acc.pageTitle || '')}</strong></div>`
      + `<div class="io-arrow">${icon('arrow')}</div><div class="io-out"><span class="tag">Out</span><p>${part('Out')}</p></div></div>`;
  }
  let i = 0;
  const level = (indent) => {
    const tag = items[i].ordered ? 'ol' : 'ul';
    let h = `<${tag}>`;
    while (i < items.length && items[i].indent >= indent) {
      if (items[i].indent > indent) {
        h = h.replace(/<\/li>$/, '') + level(items[i].indent) + '</li>';
        continue;
      }
      h += `<li>${inline(items[i].text, ctx, acc)}</li>`;
      i++;
    }
    return `${h}</${tag}>`;
  };
  let out = '';
  while (i < items.length) out += level(items[i].indent);
  return out;
}

export function renderMarkdown(md, ctx = {}) {
  const acc = { rules: [], refs: [], links: [], problems: [], headings: [], gates: [], pageTitle: '' };
  const lines = String(md).replace(/\r\n?/g, '\n').split('\n');
  let html = '';
  let title = '';
  let i = 0;
  const startsBlock = (l, next) => /^(```|#{1,4}\s|>|\s*([-*]|\d+\.)\s+|---+\s*$)/.test(l) || (l.trim().startsWith('|') && isTableSep(next));
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (line.startsWith('```')) {
      const lang = line.slice(3).trim();
      const body = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) body.push(lines[i++]);
      i++;
      html += lang === 'flow' ? renderFlow(body, ctx, acc) : `<pre><code>${esc(body.join('\n'))}\n</code></pre>`;
      continue;
    }
    const hm = line.match(/^(#{1,4})\s+(.*)$/);
    if (hm) {
      const n = hm[1].length;
      const text = hm[2].trim();
      if (n === 1 && !title) { title = plain(text); acc.pageTitle = title; }
      const id = slug(plain(text));
      if (n === 2) acc.headings.push({ id, text: plain(text) });
      html += `<h${n} id="${esc(id)}">${inline(text, { ...ctx, noRefs: n === 1 }, acc)}</h${n}>`;
      i++;
      continue;
    }
    if (line.startsWith('>')) {
      const body = [];
      while (i < lines.length && lines[i].startsWith('>')) body.push(lines[i++].replace(/^>\s?/, ''));
      const text = body.join(' ');
      html += /^load this when/i.test(text)
        ? `<aside class="load-when"><span class="label">Load when</span><p>${inline(text.replace(/^load this when\s*/i, ''), ctx, acc)}</p></aside>`
        : `<blockquote><p>${inline(text, ctx, acc)}</p></blockquote>`;
      continue;
    }
    if (line.trim().startsWith('|') && isTableSep(lines[i + 1])) {
      const header = splitRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(splitRow(lines[i++]));
      html += renderTable(header, rows, ctx, acc);
      continue;
    }
    if (/^---+\s*$/.test(line)) { html += '<hr>'; i++; continue; }
    if (LIST_RE.test(line)) {
      const items = [];
      while (i < lines.length && lines[i].trim()) {
        const m = lines[i].match(LIST_RE);
        if (m) items.push({ indent: m[1].length, ordered: /\d/.test(m[2]), text: m[3] });
        else if (/^\s/.test(lines[i]) && items.length) items[items.length - 1].text += ` ${lines[i].trim()}`;
        else break;
        i++;
      }
      html += renderList(items, ctx, acc);
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !(para.length && startsBlock(lines[i], lines[i + 1]))) para.push(lines[i++].trim());
    html += `<p>${inline(para.join(' '), ctx, acc)}</p>`;
  }
  return { html, title, ...acc };
}

export const collectRules = (md) => renderMarkdown(md).rules;

// ---------- site ----------

const RANK = { 'README.md': 0, 'routing.md': 1, phases: 2, 'cases.md': 3, 'artifacts.md': 4, 'metrics.md': 5, 'open-questions.md': 6 };
const phaseNum = (f) => parseInt(path.basename(f), 10);

function listMarkdown(src) {
  const out = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) walk(f);
      else if (e.name.endsWith('.md')) out.push(path.relative(src, f).split(path.sep).join('/'));
    }
  };
  walk(src);
  return out;
}

function orderGroup(files) {
  const key = (rel) => {
    const parts = rel.split('/');
    const first = parts[1];
    const rank = first in RANK ? RANK[first] : 5.5;
    const sub = parts.length > 2 ? (Number.isNaN(phaseNum(rel)) ? 999 : phaseNum(rel)) : 0;
    return [rank, sub, rel];
  };
  return files.sort((a, b) => {
    const [ra, sa, xa] = key(a);
    const [rb, sb, xb] = key(b);
    return ra - rb || sa - sb || xa.localeCompare(xb);
  });
}

const htmlPath = (rel) => (rel === 'INDEX.md' ? 'index.html' : rel.replace(/\.md$/, '.html'));
const label = (rel, title) => (/(^|\/)README\.md$/.test(rel) && rel.includes('/') ? 'Overview' : title.split(':')[0].trim());

function sidebar(pages, current) {
  const root = '../'.repeat(current.split('/').length - 1);
  const link = (rel, text, cls = '') => {
    const here = htmlPath(rel) === current;
    return `<a class="${cls}${here ? ' current' : ''}" href="${root}${htmlPath(rel)}"${here ? ' aria-current="page"' : ''}>${esc(text)}</a>`;
  };
  let h = `<nav class="sidebar" aria-label="Playbook PRDs"><a class="brand" href="${root}index.html">Playbook PRDs</a>`
    + `<a class="all-rules${current === 'rules.html' ? ' current' : ''}" href="${root}rules.html">All rules</a>`;
  const groups = [...new Set(pages.filter((p) => p.rel.includes('/')).map((p) => p.rel.split('/')[0]))]
    .sort((a, b) => (a === '_shared' ? -1 : b === '_shared' ? 1 : a.localeCompare(b)));
  for (const g of groups) {
    const files = orderGroup(pages.filter((p) => p.rel.startsWith(`${g}/`)).map((p) => p.rel));
    const byRel = new Map(pages.map((p) => [p.rel, p]));
    const open = current.startsWith(`${g}/`) ? ' open' : '';
    h += `<details class="group"${open}><summary>${icon(groupIcon(g))}<span>${esc(g === '_shared' ? 'Shared by every playbook' : g)}</span></summary><ul>`;
    let inPhases = false;
    for (const rel of files) {
      const phase = rel.split('/').length > 2;
      if (phase && !inPhases) { h += '<li class="sub"><span class="sub-title">Phases</span><ul>'; inPhases = true; }
      if (!phase && inPhases) { h += '</ul></li>'; inPhases = false; }
      h += `<li>${link(rel, label(rel, byRel.get(rel).title))}</li>`;
    }
    if (inPhases) h += '</ul></li>';
    h += '</ul></details>';
  }
  return `${h}<button class="theme-toggle" type="button" data-theme-toggle aria-label="Switch light or dark theme">◐ <span>Theme</span></button></nav>`;
}

function pager(pages, rel) {
  const g = rel.split('/')[0];
  if (!rel.includes('/')) return '';
  const files = orderGroup(pages.filter((p) => p.rel.startsWith(`${g}/`)).map((p) => p.rel));
  const i = files.indexOf(rel);
  const from = path.posix.dirname(rel);
  const a = (r, cls, word) => {
    const t = pages.find((p) => p.rel === r).title;
    return `<a class="${cls}" href="${path.posix.relative(from, htmlPath(r))}"><span>${word}</span>${esc(label(r, t))}</a>`;
  };
  return `<nav class="pager">${i > 0 ? a(files[i - 1], 'prev', 'Previous') : '<span></span>'}${i < files.length - 1 ? a(files[i + 1], 'next', 'Next') : ''}</nav>`;
}

function shell({ title, current, nav, body, toc, kicker }) {
  const root = '../'.repeat(current.split('/').length - 1);
  const crumbs = current.includes('/') ? `<div class="crumbs">${esc(current.split('/')[0])}${kicker ? ` · ${esc(kicker)}` : ''}</div>` : '';
  const tocHtml = toc.length > 2 ? `<aside class="toc"><span class="label">On this page</span>${toc.map((t) => `<a href="#${esc(t.id)}">${esc(t.text)}</a>`).join('')}</aside>` : '';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · Playbook PRDs</title><link rel="icon" href="data:,"><link rel="stylesheet" href="${root}assets/prd.css">
<script>try{var t=localStorage.getItem('prd-theme');if(t)document.documentElement.dataset.theme=t}catch(e){}</script></head>
<body><div class="layout">${nav}<main class="content">${crumbs}${body}</main>${tocHtml}</div>
<script src="${root}assets/prd.js"></script></body></html>
`;
}

function rulesPage(all, ctxFor) {
  const groups = [...new Set(all.map((r) => r.group))];
  let rows = '';
  for (const r of all) {
    const ctx = ctxFor('rules.html', r.src);
    const acc = { rules: [], refs: [], links: [], problems: [] };
    rows += `<tr data-group="${esc(r.group)}"><td><a class="rid" href="${esc(r.href)}#${esc(r.id)}">${esc(r.id)}</a></td>`
      + `<td>${inline(r.rule, ctx, acc)}</td><td class="muted">${inline(r.why, ctx, acc)}</td>`
      + `<td class="impl">${inline(r.impl, ctx, acc)}</td><td class="muted">${esc(r.page)}</td></tr>`;
  }
  return '<h1 id="all-rules">All rules</h1><aside class="load-when"><span class="label">Load when</span><p>you look for a rule by its words, its ID or its playbook, or review every rule of one playbook at once.</p></aside>'
    + `<div class="filters"><input type="search" data-filter="#rules-table tbody tr" placeholder="Filter by word or ID" aria-label="Filter rules">`
    + `<select data-group-filter="#rules-table tbody tr" aria-label="Playbook"><option value="">Every playbook</option>${groups.map((g) => `<option>${esc(g)}</option>`).join('')}</select>`
    + `<span class="count" data-count="#rules-table tbody tr"></span></div>`
    + `<div class="table-wrap"><table id="rules-table" class="rules-table"><thead><tr><th>ID</th><th>Rule</th><th>Why</th><th>Implemented in</th><th>Page</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function prepareOut(out) {
  if (fs.existsSync(out)) {
    const entries = fs.readdirSync(out);
    if (entries.length && !entries.includes(MARKER)) throw new Error(`refusing to overwrite ${out}: not a PRD site folder (no ${MARKER})`);
    for (const e of entries) fs.rmSync(path.join(out, e), { recursive: true, force: true });
  }
  fs.mkdirSync(path.join(out, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(out, MARKER), 'Generated by tools/prd/build.mjs; removed and rewritten on every build.\n');
}

export function build({ src, out, ownerRulesText, repoRoot }) {
  const errors = [];
  const ownerRules = parseOwnerRules(ownerRulesText ?? readOwnerRules(repoRoot));
  const rels = listMarkdown(src);
  const sources = new Map(rels.map((rel) => [rel, fs.readFileSync(path.join(src, rel), 'utf8')]));

  // Pass 1: every rule ID and the page that holds it.
  const ruleIndex = new Map();
  const ruleInfo = [];
  for (const rel of rels) {
    for (const r of collectRules(sources.get(rel))) {
      if (!r.id) continue;
      if (ruleIndex.has(r.id)) { errors.push(`${rel}: duplicate rule ID ${r.id} (first in ${ruleIndex.get(r.id).replace(/\.html$/, '.md')})`); continue; }
      ruleIndex.set(r.id, htmlPath(rel));
    }
  }

  // Any prefix that defines a rule is a PRD prefix, beside the standard's own (docs/standards/playbook-prd.md §4).
  const prefixes = new Set(['RUN', 'BUG', 'FEAT', 'REV', 'FB', 'DOC', ...[...ruleIndex.keys()].map((id) => id.split('-')[0])]);
  const prdId = new RegExp(`\\b(?:${[...prefixes].join('|')})-[A-Z0-9]+-\\d{2}\\b`, 'g');
  // A link is resolved from the Markdown file that holds it (rel) and written relative to the page that shows it
  // (pageHref): the same page, or rules.html for a rule shown on the all-rules page.
  const ctxFor = (pageHref, rel) => ({
    prdId,
    ownerRules,
    ruleIndex,
    pageHref,
    resolveLink: (p) => {
      if (!rel) return p.endsWith('.md') ? p.slice(0, -3) + '.html' : p;
      const abs = path.resolve(path.dirname(path.join(src, rel)), p);
      if (abs.startsWith(path.resolve(src) + path.sep)) {
        const target = path.relative(src, abs).split(path.sep).join('/');
        return path.posix.relative(path.posix.dirname(pageHref), htmlPath(target)) || path.posix.basename(htmlPath(target));
      }
      if (!out) return p;
      const fromDir = path.dirname(path.join(out, pageHref));
      return path.relative(fromDir, abs).split(path.sep).join('/');
    },
  });

  // Pass 2: render and check.
  const pages = [];
  for (const rel of rels) {
    const r = renderMarkdown(sources.get(rel), ctxFor(htmlPath(rel), rel));
    for (const p of r.problems) errors.push(`${rel}: ${p}`);
    for (const id of r.refs) if (!ruleIndex.has(id)) errors.push(`${rel}: unknown rule reference ${id}`);
    for (const l of r.links) {
      if (!l) continue;
      if (!fs.existsSync(path.resolve(path.dirname(path.join(src, rel)), l))) errors.push(`${rel}: broken link ${l}`);
    }
    const group = rel.includes('/') ? rel.split('/')[0] : 'index';
    for (const rule of r.rules) if (rule.id) ruleInfo.push({ ...rule, group, src: rel, href: htmlPath(rel), page: `${rel.replace(/\.md$/, '')}` });
    pages.push({ rel, title: r.title || rel, html: r.html, toc: r.headings, gates: r.gates });
  }

  // Page dressing: an icon on each playbook and phase title, numbers on each playbook overview, "Phase k of n".
  for (const p of pages) {
    const parts = p.rel.split('/');
    if (parts.length < 2) continue;
    const g = parts[0];
    const phases = orderGroup(pages.filter((q) => q.rel.startsWith(`${g}/phases/`)).map((q) => q.rel));
    if (parts.length > 2 && parts[1] === 'phases') {
      p.kicker = `Phase ${phases.indexOf(p.rel) + 1} of ${phases.length}`;
      p.html = p.html.replace(/<h1 id="([^"]*)">/, `<h1 id="$1"><span class="h1-icon">${icon(iconFor(p.title))}</span>`);
    }
    if (parts[1] === 'README.md') {
      const inGroup = pages.filter((q) => q.rel.startsWith(`${g}/`));
      const gates = inGroup.flatMap((q) => q.gates || []);
      const stat = (n, what) => `<div class="stat"><b>${n}</b> <span>${what}</span></div>`;
      const stats = `<div class="stats">${stat(ruleInfo.filter((x) => x.group === g).length, 'rules')}`
        + (phases.length ? stat(phases.length, 'phases') : '')
        + [['human', 'owner decisions'], ['evidence', 'evidence gates'], ['check', 'check gates']]
          .map(([t, what]) => [gates.filter((x) => x.type === t).length, what]).filter(([n]) => n).map(([n, what]) => stat(n, what)).join('')
        + '</div>';
      p.html = p.html.replace(/<h1 id="([^"]*)">/, `<h1 id="$1"><span class="h1-icon">${icon(groupIcon(g))}</span>`);
      p.html = /<\/aside>/.test(p.html) ? p.html.replace(/<\/aside>/, `</aside>${stats}`) : p.html.replace(/<\/h1>/, `</h1>${stats}`);
    }
  }

  if (out) {
    prepareOut(out);
    const here = path.dirname(fileURLToPath(import.meta.url));
    fs.copyFileSync(path.join(here, 'site.css'), path.join(out, 'assets', 'prd.css'));
    fs.copyFileSync(path.join(here, 'site.js'), path.join(out, 'assets', 'prd.js'));
    const all = pages;
    for (const p of all) {
      const current = htmlPath(p.rel);
      const file = path.join(out, current);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, shell({ title: p.title, current, nav: sidebar(all, current), body: p.html + pager(all, p.rel), toc: p.toc, kicker: p.kicker }));
    }
    fs.writeFileSync(path.join(out, 'rules.html'), shell({
      title: 'All rules', current: 'rules.html', nav: sidebar(all, 'rules.html'), toc: [],
      body: rulesPage(ruleInfo, ctxFor),
    }));
  }
  return { pages: pages.length, rules: ruleInfo.length, errors };
}

function readOwnerRules(repoRoot) {
  if (!repoRoot) return '';
  const dir = path.join(repoRoot, 'rules');
  if (!fs.existsSync(dir)) return '';
  return fs.readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
}

function main(argv) {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const opts = { src: path.join(repoRoot, 'docs', 'prd'), out: path.join(repoRoot, 'local', 'prd-site'), check: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--check') opts.check = true;
    else if ((a === '--src' || a === '--out') && argv[i + 1]) opts[a.slice(2)] = path.resolve(argv[++i]);
    else {
      process.stderr.write(`usage: node tools/prd/build.mjs [--src <dir>] [--out <dir>] [--check]\nunknown argument: ${a}\n`);
      return 2;
    }
  }
  if (!fs.existsSync(opts.src)) { process.stderr.write(`no source folder: ${opts.src}\n`); return 2; }
  const out = opts.check ? null : opts.out;
  let r;
  try {
    r = build({ src: opts.src, out, repoRoot });
  } catch (e) {
    process.stderr.write(`${e.message}\n`);
    return 2;
  }
  for (const e of r.errors) process.stdout.write(`error: ${e}\n`);
  process.stdout.write(`prd: ${r.pages} pages, ${r.rules} rules, ${r.errors.length} errors${out ? ` -> ${out}` : ' (check only)'}\n`);
  return r.errors.length ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));

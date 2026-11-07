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

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = (s) => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');
const plain = (s) => s.replace(/`([^`]*)`/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim();
const isExternal = (url) => /^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('#') || url.startsWith('/');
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

function inline(text, ctx, acc) {
  const tokens = [];
  const keep = (html) => `\u0001${tokens.push(html) - 1}\u0001`;
  let s = String(text).replace(/`([^`]+)`/g, (_, c) => keep(`<code>${esc(c)}</code>`));
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) =>
    keep(`<a href="${esc(linkHref(url, ctx, acc.links))}">${inline(label, { ...ctx, noRefs: true }, acc)}</a>`));
  s = esc(s);
  if (!ctx.noRefs) {
    s = s.replace(PRD_ID, (id) => {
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
  return s.replace(/\u0001(\d+)\u0001/g, (_, n) => tokens[Number(n)]);
}

// ---------- blocks ----------

const splitRow = (line) => {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  return s.split(/(?<!\\)\|/).map((c) => c.replace(/\\\|/g, '|').trim());
};
const isTableSep = (line) => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(line || '');
const LIST_RE = /^(\s*)([-*]|\d+\.)\s+(.*)$/;

function renderTable(header, rows, ctx, acc) {
  const h = header.map((c) => plain(c).toLowerCase());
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
      out += `<article class="gate gate-${type}" id="gate-${esc(id.replace(/\s+/g, '-'))}"><header><span class="gid">${esc(id)}</span>`
        + `<span class="badge badge-${type}">${esc(plain(r[1] || ''))}</span></header><dl>`;
      for (let i = 2; i < header.length; i++) out += `<dt>${esc(plain(header[i]))}</dt><dd>${inline(r[i] || '', ctx, acc)}</dd>`;
      out += '</dl></article>';
    }
    return out + '</div>';
  }
  if (h[0] === 'phase' && h.includes('gate')) {
    const gi = h.indexOf('gate');
    let out = '<ol class="flow">';
    for (const r of rows) {
      const link = r.map((c) => (c || '').match(/\[[^\]]+\]\(([^)\s]+)\)/)).find(Boolean);
      const badges = (r[gi] || '').split(/\s*[,/;]\s*/).map((g) => g.trim()).filter((g) => g && !/^(none|-|—)$/i.test(g))
        .map((g) => {
          const m = g.match(/^(.+?)\s*\(([^)]+)\)$/);
          return `<span class="badge badge-${gateType(m ? m[2] : g)}">${esc(plain(m ? m[1] : g))}</span>`;
        }).join('');
      const others = r.map((c, i) => (i === 0 || i === gi || /\]\(/.test(c || '') ? '' : c || '')).filter(Boolean);
      const body = `<span class="phase">${inline(plain(r[0] || ''), { ...ctx, noRefs: true }, acc)}</span>`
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

function renderList(items, ctx, acc) {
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
  const acc = { rules: [], refs: [], links: [], problems: [], headings: [] };
  const lines = String(md).replace(/\r\n?/g, '\n').split('\n');
  let html = '';
  let title = '';
  let i = 0;
  const startsBlock = (l, next) => /^(```|#{1,4}\s|>|\s*([-*]|\d+\.)\s+|---+\s*$)/.test(l) || (l.trim().startsWith('|') && isTableSep(next));
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (line.startsWith('```')) {
      const body = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) body.push(lines[i++]);
      i++;
      html += `<pre><code>${esc(body.join('\n'))}\n</code></pre>`;
      continue;
    }
    const hm = line.match(/^(#{1,4})\s+(.*)$/);
    if (hm) {
      const n = hm[1].length;
      const text = hm[2].trim();
      if (n === 1 && !title) title = plain(text);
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
    h += `<details class="group"${open}><summary>${esc(g === '_shared' ? 'Shared by every playbook' : g)}</summary><ul>`;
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
  return h + '</nav>';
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

function shell({ title, current, nav, body, toc }) {
  const root = '../'.repeat(current.split('/').length - 1);
  const crumbs = current.includes('/') ? `<div class="crumbs">${esc(current.split('/')[0])}</div>` : '';
  const tocHtml = toc.length > 2 ? `<aside class="toc"><span class="label">On this page</span>${toc.map((t) => `<a href="#${esc(t.id)}">${esc(t.text)}</a>`).join('')}</aside>` : '';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · Playbook PRDs</title><link rel="icon" href="data:,"><link rel="stylesheet" href="${root}assets/prd.css"></head>
<body><div class="layout">${nav}<main class="content">${crumbs}${body}</main>${tocHtml}</div>
<script src="${root}assets/prd.js"></script></body></html>
`;
}

function rulesPage(all, ctxFor) {
  const groups = [...new Set(all.map((r) => r.group))];
  let rows = '';
  for (const r of all) {
    const ctx = ctxFor('rules.html');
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

  const ctxFor = (pageHref, rel) => ({
    ownerRules,
    ruleIndex,
    pageHref,
    resolveLink: (p) => {
      if (!rel) return p.endsWith('.md') ? p.slice(0, -3) + '.html' : p;
      const abs = path.resolve(path.dirname(path.join(src, rel)), p);
      if (abs.startsWith(path.resolve(src) + path.sep)) {
        const target = path.relative(src, abs).split(path.sep).join('/');
        return path.posix.relative(path.posix.dirname(rel), htmlPath(target)) || path.posix.basename(htmlPath(target));
      }
      if (!out) return p;
      const fromDir = path.dirname(path.join(out, htmlPath(rel)));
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
    for (const rule of r.rules) if (rule.id) ruleInfo.push({ ...rule, group, href: htmlPath(rel), page: `${rel.replace(/\.md$/, '')}` });
    pages.push({ rel, title: r.title || rel, html: r.html, toc: r.headings });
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
      fs.writeFileSync(file, shell({ title: p.title, current, nav: sidebar(all, current), body: p.html + pager(all, p.rel), toc: p.toc }));
    }
    fs.writeFileSync(path.join(out, 'rules.html'), shell({
      title: 'All rules', current: 'rules.html', nav: sidebar(all, 'rules.html'), toc: [],
      body: rulesPage(ruleInfo, (h) => ctxFor(h, null)),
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

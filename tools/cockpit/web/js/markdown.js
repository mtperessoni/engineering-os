// @ts-check
// An agent's message as markup (plan 017): the Markdown agents write (headings, paragraphs, lists, quotes, rules, code
// fences, tables, bold, italic, code, links). Every text goes through html``, so nothing in a message becomes markup
// of its own (CKP-NFR-05): raw HTML shows as text, and only http(s) links become links. No dependency (CKP-PRIN-05).
import { html } from './html.js';

const LIST = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
// One rule for "this line starts a heading, quote or fence", used to open a block and to end a paragraph: two rules
// that disagreed once left a paragraph empty and the loop on the same line forever (review, Critical).
const HEADING = /^\s{0,3}(#{1,6})\s+(.*)$/;
const FENCE = /^\s*(```|~~~)/;
const OPENS = /^\s{0,3}(#{1,6}\s|>)|^\s*(```|~~~)/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
const ROW = /^\s*\|.*\|\s*$/;
const SEP = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;

/** Inline spans: `code`, **bold**, *italic* or _italic_, [text](url). A link to a file or another scheme is its text. */
function inline(s) {
  const out = [];
  const re = /`([^`]+)`|\*\*([^*]+)\*\*|__([^_]+)__|\*([^*\s][^*]*)\*|(?<![\w])_([^_\s][^_]*)_(?![\w])|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let at = 0, m;
  while ((m = re.exec(s))) {
    if (m.index > at) out.push(s.slice(at, m.index));
    if (m[1] != null) out.push(html`<code>${m[1]}</code>`);
    else if (m[2] != null || m[3] != null) out.push(html`<b>${inline(m[2] ?? m[3])}</b>`);
    else if (m[4] != null || m[5] != null) out.push(html`<i>${inline(m[4] ?? m[5])}</i>`);
    else if (/^https?:\/\/[^\s"'<>]+$/i.test(m[7])) out.push(html`<a href="${m[7]}" target="_blank" rel="noopener noreferrer">${inline(m[6])}</a>`);
    else out.push(html`<span class="md-ref" title="${m[7]}">${inline(m[6])}</span>`);
    at = re.lastIndex;
  }
  if (at < s.length) out.push(s.slice(at));
  return out;
}

const cells = (row) => row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());

/** The list starting at line i: items by indentation, a deeper item opens a nested list. Returns [markup, next i]. */
function list(lines, i) {
  const first = LIST.exec(lines[i]);
  const indent = first[1].length;
  const ordered = /\d/.test(first[2]);
  const start = ordered ? Number.parseInt(first[2], 10) : 1;
  const items = [];
  while (i < lines.length) {
    const m = LIST.exec(lines[i]);
    if (!m) {
      // A fenced block indented under the item is code in that item (numbered steps often carry one).
      const f = items.length && /^\s+/.test(lines[i]) ? FENCE.exec(lines[i]) : null;
      if (f) {
        const pad = /^\s*/.exec(lines[i])[0].length;
        const body = [];
        i++;
        while (i < lines.length && !lines[i].trim().startsWith(f[1])) body.push(lines[i++].replace(new RegExp(`^\\s{0,${pad}}`), ''));
        i++;
        items.at(-1).sub.push(html`<pre class="md-code"><code>${body.join('\n')}</code></pre>`);
        continue;
      }
      // A continuation line, indented under the item, joins its text; anything else ends the list.
      if (items.length && /^\s+\S/.test(lines[i]) && !LIST.test(lines[i])) { items.at(-1).text += ` ${lines[i].trim()}`; i++; continue; }
      break;
    }
    if (m[1].length > indent && items.length) { const [sub, j] = list(lines, i); items.at(-1).sub.push(sub); i = j; continue; }
    if (m[1].length < indent || /\d/.test(m[2]) !== ordered) break;
    items.push({ text: m[3], sub: [] });
    i++;
  }
  const lis = items.map((it) => html`<li>${inline(it.text)}${it.sub}</li>`);
  return [ordered ? html`<ol${start !== 1 ? html` start="${start}"` : ''}>${lis}</ol>` : html`<ul>${lis}</ul>`, i];
}

/** Markdown text → markup; '' for nothing. */
export function md(text) {
  const lines = String(text ?? '').replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    const fence = FENCE.exec(l);
    if (fence) {
      const body = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence[1])) body.push(lines[i++]);
      i++;
      out.push(html`<pre class="md-code"><code>${body.join('\n')}</code></pre>`);
      continue;
    }
    const h = HEADING.exec(l);
    if (h) { out.push(html`<div class="md-h md-h${h[1].length}">${inline(h[2].replace(/\s#+\s*$/, ''))}</div>`); i++; continue; }
    if (RULE.test(l)) { out.push(html`<hr>`); i++; continue; }
    if (ROW.test(l) && i + 1 < lines.length && SEP.test(lines[i + 1])) {
      const head = cells(l);
      const rows = [];
      i += 2;
      while (i < lines.length && ROW.test(lines[i])) rows.push(cells(lines[i++]));
      out.push(html`<div class="table-wrap"><table class="md-table"><thead><tr>${head.map((c) => html`<th>${inline(c)}</th>`)}</tr></thead><tbody>${
        rows.map((r) => html`<tr>${head.map((_, k) => html`<td>${inline(r[k] ?? '')}</td>`)}</tr>`)}</tbody></table></div>`);
      continue;
    }
    if (/^\s{0,3}>/.test(l)) {
      const body = [];
      while (i < lines.length && /^\s{0,3}>/.test(lines[i])) body.push(lines[i++].replace(/^\s{0,3}>\s?/, ''));
      out.push(html`<blockquote>${md(body.join('\n'))}</blockquote>`);
      continue;
    }
    if (LIST.test(l)) { const [m, j] = list(lines, i); out.push(m); i = j; continue; }
    const para = [];
    while (i < lines.length && lines[i].trim() && !LIST.test(lines[i]) && !OPENS.test(lines[i]) && !RULE.test(lines[i])
      && !(ROW.test(lines[i]) && SEP.test(lines[i + 1] ?? ''))) para.push(lines[i++].trim());
    if (!para.length) para.push(lines[i++].trim()); // a guard: every pass of the loop takes at least one line
    out.push(html`<p>${inline(para.join(' '))}</p>`);
  }
  return html`${out}`;
}

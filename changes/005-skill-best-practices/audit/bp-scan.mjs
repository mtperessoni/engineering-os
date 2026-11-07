#!/usr/bin/env node
// Read-only scan of skill folders against the mechanical items of Anthropic's "Skill authoring best practices".
// usage: node bp-scan.mjs <skill dir>...   -> one JSON line per skill
import fs from 'node:fs';
import path from 'node:path';

const SEQ = /\b(first|then|finally|after that|next,)\b/i;
const PERSON = /\b(I can|I will|I'll|you can|you should|you'll|we can)\b/i;
const DATEISH = /\b(before|after|until|since|as of|by)\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+20\d\d|\b(before|after|until|as of)\s+20\d\d|\b20\d\d-\d\d-\d\d\b/i;
const WINPATH = /(?<![\\`])\b[\w.-]+\\[\w.-]+\\?[\w.-]*/g;
const MCP_BARE = /\bmcp__[\w-]+__[\w-]+/g;
const MCP_QUAL = /\b[A-Z][\w-]*:[a-z_]+\b/g;

function frontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { fm: null, body: text };
  const fm = {};
  const lines = m[1].split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const kv = lines[i].match(/^([A-Za-z_-]+):\s*(.*)$/);
    if (!kv) continue;
    let v = kv[2];
    if (/^[>|]-?\s*$/.test(v)) { const buf = []; while (i + 1 < lines.length && /^\s+/.test(lines[i + 1])) buf.push(lines[++i].trim()); v = buf.join(' '); }
    fm[kv[1]] = v.replace(/^["']|["']$/g, '');
  }
  return { fm, body: text.slice(m[0].length) };
}

const links = (text) => [...text.matchAll(/\]\(([^)\s#]+\.(?:md|txt|ya?ml|json|mjs|js|py|sh|tmpl))(?:#[^)]*)?\)|`((?:references|assets|scripts|reference)\/[\w./-]+)`/g)].map((m) => m[1] || m[2]);

function scan(dir) {
  const f = path.join(dir, 'SKILL.md');
  const text = fs.readFileSync(f, 'utf8');
  const { fm, body } = frontmatter(text);
  const name = fm?.name ?? '';
  const desc = fm?.description ?? '';
  const out = { skill: path.basename(dir), issues: [], info: {} };
  const add = (id, msg) => out.issues.push(`${id}: ${msg}`);

  // Frontmatter / naming
  if (!fm) add('BP-FM', 'no frontmatter');
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || name.length > 64) add('BP-NAME', `invalid name "${name}"`);
  if (/anthropic|claude/.test(name)) add('BP-NAME', 'reserved word in name');
  if (name && name !== path.basename(dir)) add('BP-NAME', `name "${name}" != folder`);
  out.info.gerund = /^[a-z]+ing(-|$)/.test(name);
  // Description
  out.info.desc_chars = desc.length;
  if (desc.length > 1024) add('BP-DESC', `description ${desc.length} > 1024`);
  if (/[<>]/.test(desc)) add('BP-DESC', 'XML-like brackets in description');
  if (PERSON.test(desc)) add('BP-DESC', `not third person: "${desc.match(PERSON)[0]}"`);
  if (!/\bwhen\b/i.test(desc)) add('BP-DESC', 'no "when to use" trigger');
  if (SEQ.test(desc)) add('BP-DESC', `sequence word "${desc.match(SEQ)[0]}" (workflow in description)`);
  // Size
  const lines = text.split(/\r?\n/).length;
  const tokens = Math.round(body.length / 4);
  out.info.lines = lines; out.info.body_tokens_est = tokens;
  if (lines > 500) add('BP-SIZE', `SKILL.md ${lines} lines > 500`);
  if (tokens > 5000) add('BP-SIZE', `body ~${tokens} tokens > 5k`);
  // References: depth and TOC
  const refs = [...new Set(links(body))].filter((r) => !/^https?:/.test(r));
  out.info.refs = refs.length;
  const missing = [], nested = [], noToc = [];
  for (const r of refs) {
    const p = path.resolve(dir, r);
    if (!p.startsWith(path.resolve(dir))) continue; // outside the skill (shared files) checked separately
    if (!fs.existsSync(p)) { missing.push(r); continue; }
    if (!/\.md$/.test(r)) continue;
    const t = fs.readFileSync(p, 'utf8');
    const inner = links(t).filter((x) => !/^https?:/.test(x) && fs.existsSync(path.resolve(path.dirname(p), x)) && /\.md$/.test(x));
    if (inner.length) nested.push(`${r} -> ${inner.slice(0, 3).join(', ')}`);
    const n = t.split(/\r?\n/).length;
    if (n > 100 && !/^#+\s*(contents|table of contents|index)\b/im.test(t.split(/\r?\n/).slice(0, 25).join('\n'))) noToc.push(`${r} (${n} lines)`);
  }
  const outside = refs.filter((r) => !path.resolve(dir, r).startsWith(path.resolve(dir)));
  out.info.refs_outside_skill = outside.length;
  if (missing.length) add('BP-REF', `missing: ${missing.join(', ')}`);
  if (nested.length) add('BP-NEST', `nested refs: ${nested.join(' | ')}`);
  if (noToc.length) add('BP-TOC', `>100 lines without TOC: ${noToc.join(', ')}`);
  // All md files of the skill: time-sensitive, Windows paths, MCP names
  const all = [];
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (!/^(node_modules|\.git)$/.test(e.name)) walk(p); } else all.push(p); } })(dir);
  const md = all.filter((p) => /\.md$/.test(p));
  const dates = [], win = [], mcp = [];
  for (const p of md) {
    const rel = path.relative(dir, p).replace(/\\/g, '/');
    fs.readFileSync(p, 'utf8').split(/\r?\n/).forEach((l, i) => {
      if (DATEISH.test(l)) dates.push(`${rel}:${i + 1}`);
      const w = (l.match(WINPATH) || []).filter((x) => !/^\\[nrt]/.test(x) && /\\/.test(x) && !/\\[nrtdsbw(]/.test(x));
      if (w.length && !/regex|\\\\/.test(l)) win.push(`${rel}:${i + 1}`);
      if (MCP_BARE.test(l)) mcp.push(`${rel}:${i + 1}`);
    });
  }
  if (dates.length) add('BP-TIME', `date-bound text (${dates.length}): ${dates.slice(0, 5).join(', ')}`);
  if (win.length) add('BP-PATH', `backslash paths (${win.length}): ${win.slice(0, 5).join(', ')}`);
  if (mcp.length) add('BP-MCP', `harness tool ids mcp__* (${mcp.length}): ${mcp.slice(0, 3).join(', ')} (best practice: Server:tool)`);
  // Workflow patterns in SKILL.md
  out.info.checklist = /^\s*- \[ \]/m.test(body);
  out.info.feedback_loop = /(if .{0,40}fail|return to (step|S\d)|until .{0,30}pass|only proceed)/i.test(body);
  // Scripts and evals
  const scripts = all.filter((p) => /\.(py|sh|mjs|js|cjs|ps1)$/.test(p) && !/node_modules/.test(p));
  out.info.scripts = scripts.length;
  out.info.evals_dir = fs.existsSync(path.join(dir, 'evals'));
  out.info.files = all.length;
  out.info.maturity = (text.match(/eos-maturity:\s*"?([a-z-]+)/) || [])[1] ?? null;
  return out;
}

for (const d of process.argv.slice(2)) {
  try { console.log(JSON.stringify(scan(d))); } catch (e) { console.log(JSON.stringify({ skill: path.basename(d), error: String(e.message) })); }
}

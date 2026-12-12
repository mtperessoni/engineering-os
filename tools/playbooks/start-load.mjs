#!/usr/bin/env node
// The start-load meter of a playbook (plan 086 S2): the words a run reads before its first real action, from the files, never
// from a heading. Two figures, reported apart, both in words (as `wc -w` counts them) with the bytes / 4 token estimate beside:
//   start      SKILL.md plus every Know-how read whose condition names a start ("when the run starts", "before the first ledger
//              line", "before Dedup", "before the scan"), a section where one is named, and the second hop through
//              `references/phases/s0-start.md` where it says "now" (`shared/x.md` §1 now);
//   triggered  the reads a tool or a step triggers (`ledger.mjs --help`, the run clock, estimating, redaction, state.yaml, a host
//              file): a short per-playbook list in tools/playbooks/start-reads.json, never discovered from prose.
// A size is a reported target, never a failing check. Offline, read-only. Used by tools/doc-audit/check.mjs (`s0-load`) and
// tools/playbooks/budget.test.mjs.
//   node tools/playbooks/start-load.mjs <playbook name>
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { sectionOf } from './phase.mjs';

const CORE = path.resolve(import.meta.dirname, '..', '..');

export const words = (text) => text.split(/\s+/).filter(Boolean).length;
/** The estimate the budgets of context-loading §1 use: UTF-8 bytes / 4, rounded up. About 1.58 tokens per word on these files. */
export const tokenEstimate = (text) => Math.ceil(Buffer.byteLength(text, 'utf8') / 4);

const CONDITION = /\b(?:when|before|after|if|once|until|ahead of)\b/gi;
/** A condition that names the start of a run, at the front of the condition phrase. */
const STARTS = /^(?:when the run starts|before the first ledger line|before dedup|before the scan)\b/i;
const PATH = /`([^`\s§]+\.md)(?:\s+§([^`]+?))?`/g;
const HOP = /`(shared\/[\w.-]+\.md)`\s+§([\w.]+)\s+now\b/g;

/** A playbook path as the installed skill names it: `shared/x` lives in the shared dir, the rest in the playbook folder. */
const fileOf = (bundle, shared, rel) => (rel.startsWith('shared/') ? (shared ? path.join(shared, rel.slice(7)) : null) : path.join(bundle, rel));

/** One part: { label, words, tokens, missing? }; a file or section that does not exist counts 0 and says so. */
function partOf(bundle, shared, rel, section) {
  const label = `${rel}${section ? ` §${section}` : ''}`;
  try {
    const abs = fileOf(bundle, shared, rel);
    if (!abs) throw new Error('no shared folder');
    const text = sectionOf(fs.readFileSync(abs, 'utf8').replace(/\r\n/g, '\n'), section, rel);
    return { label, rel, section: section ?? null, words: words(text), tokens: tokenEstimate(text) };
  } catch { return { label, rel, section: section ?? null, words: 0, tokens: 0, missing: true }; }
}

/** The Know-how reads that name a start, as [{ rel, section }]. Each path takes the first condition after it in its clause (a
 *  clause ends at `;` or a full stop), else the last one before it ("with the contract parts it uses: ..."); `a` or `b` are
 *  alternatives of which one is read, so the larger counts. A placeholder path (`host-<pr_host>.md`) is picked at run time and
 *  belongs to the triggered list. */
export function knowHowStartReads(skillText) {
  const lines = skillText.split(/\r?\n/);
  const start = lines.findIndex((l) => /^##\s+Know-how\s*$/i.test(l));
  if (start < 0) return [];
  const end = lines.findIndex((l, i) => i > start && /^#{1,2}\s/.test(l));
  const out = [];
  for (const line of lines.slice(start + 1, end < 0 ? undefined : end)) {
    if (!/^\s*[-*]\s/.test(line)) continue;
    for (const clause of line.replace(/^\s*[-*]\s+/, '').split(/;|\.\s/)) {
      const hits = [...clause.matchAll(PATH)].filter((m) => !/[<{]/.test(m[1]) && /^(references|assets|shared)\//.test(m[1]));
      // a section name inside backticks ("§Before the first sheet") is no condition
      const conds = [...clause.replace(/`[^`]*`/g, (c) => ' '.repeat(c.length)).matchAll(CONDITION)].map((m) => ({ at: m.index, text: clause.slice(m.index) }));
      const group = [];
      hits.forEach((m, i) => {
        const after = conds.find((c) => c.at >= m.index + m[0].length);
        const before = [...conds].reverse().find((c) => c.at < m.index);
        if (!STARTS.test((after ?? before)?.text ?? '')) return;
        const alt = i > 0 && group.length && clause.slice(hits[i - 1].index + hits[i - 1][0].length, m.index) === ' or ';
        const read = { rel: m[1], section: m[2] ?? null };
        if (alt) group[group.length - 1].push(read); else group.push([read]);
      });
      out.push(...group);
    }
  }
  return out;
}

/** The second hop: `references/phases/s0-start.md` names contract sections "now" (`shared/run-contract.md` §1 now). */
function hopReads(bundle, rel) {
  if (!/(^|\/)s0-start\.md$/.test(rel)) return [];
  try { return [...fs.readFileSync(path.join(bundle, rel), 'utf8').matchAll(HOP)].map((m) => ({ rel: m[1], section: m[2] })); } catch { return []; }
}

const keyOf = (r) => `${r.rel}§${r.section ?? ''}`;

/** The per-playbook triggered reads of `<root>/tools/playbooks/start-reads.json` ({ "<playbook>": [{ read, section? } | { command: [script, ...args] }] }); null when the file or the playbook has none. */
export function triggeredList(root, name) {
  try { const all = JSON.parse(fs.readFileSync(path.join(root, 'tools', 'playbooks', 'start-reads.json'), 'utf8')); return Array.isArray(all[name]) ? all[name] : null; } catch { return null; }
}

const helpCache = new Map();
/** The output of a tool command of the data file (the command is `node <script> <args>`). The audited root only names the
 *  command: the script runs from Core's own tools folder, never from the audited tree, and only a relative path that stays
 *  under tools/ after normalisation is accepted (an absolute path or a `..` that leaves tools/ is refused). Counted when the
 *  script exists there. */
function commandPart(command) {
  const [script, ...args] = command;
  const label = `${path.basename(String(script))} ${args.join(' ')}`.trim();
  const norm = typeof script === 'string' ? path.posix.normalize(script.split('\\').join('/')) : '';
  if (!norm || path.isAbsolute(script) || path.win32.isAbsolute(script) || !norm.startsWith('tools/') || norm.split('/').includes('..')) {
    throw new Error(`start-reads.json: command script ${JSON.stringify(script)} is refused: only a relative path under tools/ is run, from Core's own tools folder`);
  }
  const abs = path.join(CORE, ...norm.split('/'));
  if (!fs.existsSync(abs)) return { label, words: 0, tokens: 0, missing: true };
  const key = `${abs} ${args.join(' ')}`;
  if (!helpCache.has(key)) helpCache.set(key, spawnSync(process.execPath, [abs, ...args], { encoding: 'utf8', windowsHide: true, timeout: 20000 }).stdout ?? '');
  const out = helpCache.get(key);
  return { label, words: words(out), tokens: tokenEstimate(out) };
}

const sum = (parts) => ({ words: parts.reduce((a, p) => a + p.words, 0), tokens: parts.reduce((a, p) => a + p.tokens, 0), parts });

/** A whole file covers a section of the same file; a read already in `seen` is counted once. */
function distinct(reads, seen = new Set()) {
  const whole = new Set([...seen].filter((k) => k.endsWith('§')).map((k) => k.slice(0, -1)));
  for (const r of reads) if (!r.section) whole.add(r.rel);
  const out = [];
  for (const r of reads) {
    if ((r.section && whole.has(r.rel)) || seen.has(keyOf(r))) continue;
    seen.add(keyOf(r)); out.push(r);
  }
  return out;
}

/** The start figure and the triggered-reads figure of one playbook. `bundle` is its folder, `shared` the shared files folder,
 *  `root` the Core root that holds tools/ (the data file, the tool commands). `extraStart` are reads another source declares
 *  at start ({ rel, section }), `triggered` the list of the data file (null: no figure). */
export function startLoad({ bundle, shared, root = CORE, extraStart = [], triggered = null }) {
  const skillPath = path.join(bundle, 'SKILL.md');
  const skill = fs.readFileSync(skillPath, 'utf8').replace(/\r\n/g, '\n');
  // An alternative group counts once: the larger read (the bound one is unknown at the start).
  const picked = knowHowStartReads(skill).map((g) => g.map((r) => partOf(bundle, shared, r.rel, r.section)).reduce((a, b) => (b.words > a.words ? b : a)));
  const hops = picked.flatMap((p) => hopReads(bundle, p.rel));
  const seen = new Set();
  const reads = distinct([...extraStart, ...picked.map((p) => ({ rel: p.rel, section: p.section })), ...hops], seen);
  const startParts = [{ label: 'SKILL.md', words: words(skill), tokens: tokenEstimate(skill) }, ...reads.map((r) => partOf(bundle, shared, r.rel, r.section))];
  let trigParts = null;
  if (triggered) {
    trigParts = [];
    const extra = distinct(triggered.filter((t) => t.read).map((t) => ({ rel: t.read, section: t.section ?? null })), seen);
    const keep = new Set(extra.map(keyOf));
    for (const t of triggered) {
      if (t.command) trigParts.push(commandPart(t.command));
      else if (keep.has(keyOf({ rel: t.read, section: t.section ?? null }))) { keep.delete(keyOf({ rel: t.read, section: t.section ?? null })); trigParts.push(partOf(bundle, shared, t.read, t.section)); }
    }
  }
  return { start: sum(startParts), triggered: trigParts && sum(trigParts) };
}

/** `startLoad` for a playbook of a Core checkout, by name. */
export function startLoadOf(name, root = CORE, extraStart = []) {
  const bundle = path.join(root, 'playbooks', name);
  return startLoad({ bundle, shared: path.join(root, 'playbooks', '_shared'), root, extraStart, triggered: triggeredList(root, name) });
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const name = process.argv[2];
  if (!name || !fs.existsSync(path.join(CORE, 'playbooks', name, 'SKILL.md'))) { console.error('usage: start-load.mjs <playbook name>'); process.exitCode = 2; }
  else {
    const r = startLoadOf(name);
    const show = (t, x) => console.log(`${t}: ${x.words} words (about ${x.tokens} tokens, estimate bytes/4)\n${x.parts.map((p) => `  ${p.label} ${p.words}${p.missing ? ' (missing)' : ''}`).join('\n')}`);
    show('start', r.start);
    if (r.triggered) show('triggered reads', r.triggered);
  }
}

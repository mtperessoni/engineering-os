#!/usr/bin/env node
// brief: render a subagent brief from its template, so the main thread never reads the template (plan 081 slice F2).
//   node brief.mjs render <template> --run <run folder> [--set key=value]... [--set-file key=<path>]... [--out <file>]
// Fills the slots it can derive ({run}, {run name}, {skill}, {subject}, {playbook}, a ticket key from the subject, any other
// slot named like a top-level scalar of the run's state.yaml), then the --set and --set-file values. A slot is a `{text}` on
// one line; a value is matched by the slot's exact text, by its head (the text before the first `:` or `,`), and `key#2` is
// the second slot with that text. An empty value drops a list line left bare. Writes <run>/subagents/<template basename>
// (--out, relative to the run folder) and prints only: its path, the template's `tier:` line, the `unfilled: {slot}` lines
// (exit 1, nothing written) and the template's Return line. It never prints the body. Exit 2: usage or an unreadable input.
// A template with a ```text block is a prompt in a document (map-brief, review-brief §2): the block is what is rendered.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parse } from '../lib/yaml-subset.mjs';
import { playbookFile, skillsDir } from '../lib/skills.mjs';

const CORE = path.resolve(import.meta.dirname, '..', '..');
const fwd = (p) => p.replace(/\\/g, '/');
const TICKET_KEY = /^[A-Z][A-Z0-9]+-\d+$/;

/** The slots of one line: top-level `{text}` groups with the groups nested inside them, as { start, end, text, children }. */
function groupsOf(line) {
  const out = []; const stack = [];
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '{' && line[i - 1] !== '$') stack.push({ start: i, children: [] });
    else if (c === '}' && stack.length) {
      const g = stack.pop(); g.end = i + 1; g.text = line.slice(g.start + 1, i).trim();
      const isSlot = g.text !== '' && g.text[0] !== '"' && g.text[0] !== '\'';
      if (!isSlot) { for (const k of g.children) (stack.length ? stack[stack.length - 1].children : out).push(k); continue; }
      (stack.length ? stack[stack.length - 1].children : out).push(g);
    }
  }
  return out;
}
const flat = (gs) => gs.flatMap((g) => [g, ...flat(g.children)]);
const shift = (g, by) => ({ ...g, start: g.start + by, end: g.end + by, children: g.children.map((k) => shift(k, by)) });
const head = (t) => t.split(/[:,]/)[0].trim();

/** Every distinct slot text of a template, nested ones included. */
export function slotsOf(text) {
  return [...new Set(text.split('\n').flatMap((l) => flat(groupsOf(l)).map((g) => g.text)))];
}

/** Fill `text`: values and derived are Maps from key to string. -> { text, unfilled: [slot text], tier, returnLine }. */
export function renderTemplate(text, { values = new Map(), derived = new Map() } = {}) {
  const seen = new Map(); const unfilled = []; const out = [];
  const pick = (g, n) => {
    for (const k of [`${g.text}#${n}`, `${head(g.text)}#${n}`, g.text, head(g.text)]) if (values.has(k)) return values.get(k);
    if (derived.has(g.text)) return derived.get(g.text);
    return undefined;
  };
  const fill = (line, gs) => {
    let res = ''; let at = 0; let emptied = false;
    for (const g of gs) {
      const n = (seen.get(g.text) ?? 0) + 1; seen.set(g.text, n);
      res += line.slice(at, g.start); at = g.end;
      const v = pick(g, n);
      if (v !== undefined) { res += v; if (v === '') emptied = true; continue; }
      if (g.children.length) { const inner = fill(line.slice(g.start + 1, g.end - 1), g.children.map((k) => shift(k, -g.start - 1))); res += `{${inner.res}}`; emptied ||= inner.emptied; }
      else res += line.slice(g.start, g.end);
      unfilled.push(g.text);
    }
    return { res: res + line.slice(at), emptied };
  };
  for (const line of text.split('\n')) {
    const gs = groupsOf(line);
    if (!gs.length) { out.push(line); continue; }
    const { res, emptied } = fill(line, gs);
    if (emptied && /^\s*(?:[-*]|\d+\.)?\s*$/.test(res)) continue; // an emptied alternative leaves no bare list marker
    out.push(res);
  }
  const body = out.join('\n');
  return { text: body, unfilled, tier: /^tier: .+$/m.exec(body.split('\n')[0] ?? '')?.[0] ?? null, returnLine: body.split('\n').find((l) => /^\*{0,2}Return\*{0,2}(\s|$)/.test(l)) ?? null };
}

/** The prompt a template holds: its first ```text block (with the file's tier line when the block lacks one), else the file. */
export function promptOf(text) {
  const lines = text.split('\n');
  const open = lines.findIndex((l) => /^```text\s*$/.test(l));
  if (open < 0) return text;
  const close = lines.findIndex((l, i) => i > open && /^```\s*$/.test(l));
  const block = lines.slice(open + 1, close < 0 ? undefined : close);
  const tier = /^tier: /.test(lines[0]) && !/^tier: /.test(block[0] ?? '') ? [lines[0]] : [];
  return [...tier, ...block].join('\n') + '\n';
}

/** The installed skill folder `{skill}` names: the folder the template sits in when it is an installed skill, else the
 *  installed folder of the playbook the template belongs to (a Core playbooks/<name>/ file), else of the run's playbook. */
const installed = (name) => path.join(skillsDir() ?? path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'skills'), String(name || ''));
export function skillFor(templatePath, playbook) {
  const parent = path.dirname(path.dirname(templatePath));
  if (fs.existsSync(path.join(parent, 'SKILL.md')) && fs.existsSync(path.join(parent, 'shared'))) return parent;
  if (path.basename(path.dirname(parent)) === 'playbooks' && path.basename(parent) !== '_shared' && fs.existsSync(path.join(parent, 'SKILL.md'))) return installed(path.basename(parent));
  return installed(playbook);
}

/** The slots a run holds: its folder, its state.yaml scalars, the skill and a ticket key. */
export function deriveSlots({ run, state, templatePath }) {
  const d = new Map();
  for (const [k, v] of Object.entries(state)) if (typeof v === 'string' || typeof v === 'number') if (v !== '~' && v !== '') d.set(k, String(v));
  d.set('run', fwd(run)); d.set('run name', path.basename(run));
  d.set('skill', fwd(skillFor(templatePath, state.playbook)));
  if (typeof state.subject === 'string' && TICKET_KEY.test(state.subject)) { d.set('ticket key', state.subject); d.set('KEY', state.subject); }
  return d;
}

function usage(msg) { console.error(`brief.mjs: ${msg}`); console.error('usage: brief.mjs render <template> --run <run folder> [--set key=value]... [--set-file key=<path>]... [--out <file>]'); return 2; }

function main(argv) {
  const [cmd, template, ...rest] = argv;
  if (cmd !== 'render' || !template) return usage('render <template> is the one command');
  let runArg = null; let outArg = null; const values = new Map();
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i]; const next = rest[++i];
    if (next === undefined) return usage(`${a} needs a value`);
    if (a === '--run') runArg = next;
    else if (a === '--out') outArg = next;
    else if (a === '--set' || a === '--set-file') {
      const eq = next.indexOf('=');
      if (eq < 1) return usage(`${a} wants key=${a === '--set' ? 'value' : 'path'}`);
      const key = next.slice(0, eq); const raw = next.slice(eq + 1);
      try { values.set(key, a === '--set' ? raw : fs.readFileSync(raw, 'utf8').replace(/\r?\n$/, '')); } catch (e) { return usage(`${a} ${key}: ${e.message}`); }
    } else return usage(`unknown option ${a}`);
  }
  if (!runArg) return usage('--run <run folder> is required');
  const run = path.resolve(runArg);
  let state;
  try { state = parse(fs.readFileSync(path.join(run, 'state.yaml'), 'utf8')); } catch (e) { return usage(`${run}/state.yaml: ${e.message}`); }
  // the template as given, else under the run's installed skill folder, else in the Core checkout
  const skillDir = values.get('skill') ?? installed(state.playbook);
  const candidates = [path.resolve(template), path.join(skillDir, template), playbookFile(template.startsWith('shared/') ? `_shared/${template.slice(7)}` : `${state.playbook}/${template}`) ?? path.join(CORE, 'playbooks', template.startsWith('shared/') ? `_shared/${template.slice(7)}` : `${state.playbook}/${template}`)];
  const file = candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
  if (!file) return usage(`no template ${template}`);
  const derived = deriveSlots({ run, state, templatePath: file });
  const r = renderTemplate(promptOf(fs.readFileSync(file, 'utf8')), { values, derived });
  const lines = r.unfilled.map((s) => `unfilled: {${s.length > 100 ? `${s.slice(0, 100)}...` : s}}`);
  if (r.unfilled.length) { console.log(lines.join('\n')); return 1; }
  const out = path.resolve(run, outArg ?? path.join('subagents', path.basename(file)));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, r.text);
  console.log([fwd(out), r.tier, r.returnLine].filter((l) => l != null).join('\n'));
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main(process.argv.slice(2));

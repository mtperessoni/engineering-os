// What Core says: the phases of each playbook (its SKILL.md headings) and the titles of the change plans.
import fs from 'node:fs';
import path from 'node:path';
import { redactText } from '../../run-log/log.mjs';
import { num, subdirs } from './read.mjs';

const LEGACY = JSON.parse(fs.readFileSync(new URL('./legacy-steps.json', import.meta.url), 'utf8'));

/** Phases per playbook from playbooks/<playbook>/SKILL.md: each `## S0 …`, `## P1 …` (a colon or a dash may follow the
 *  key, and a bare `## S9` is a lane) or `## Finish` heading is a lane (key F for Finish); the gate IDs its heading names,
 *  `(G1, or G-REPRO)`, belong to it, and so do the numbered steps under it when the skill numbers any (plan 085 D11: the
 *  lanes come from headings and gates, numbered steps are optional). A skill with no numbered step also takes the gate a
 *  bold list item opens inside a phase (`- **G3.4 Proof:** ...`). Other `##` sections (bindings, exits) are no lane.
 *  Returns { [playbook]: { lanes: [{key, title}], steps: {n: key}, gates: {id: key} } }. */
export function phasesOf(core) {
  const root = path.join(core, 'playbooks');
  const out = {};
  for (const pb of subdirs(root)) {
    let text;
    try { text = fs.readFileSync(path.join(root, pb, 'SKILL.md'), 'utf8'); } catch { continue; }
    const lanes = [];
    const steps = {};
    const gates = {};
    let cur = null;
    const itemGates = []; // [id, lane]: a bold gate item inside a phase
    let flow = false; // plan 099: a SKILL.md with no phase headings has a "## Default flow" list; its item <n> is lane P<n>
    for (const line of text.split(/\r?\n/)) {
      const h = /^##\s+(.*)$/.exec(line);
      if (h) flow = /^Default flow\s*$/i.test(h[1].trim());
      const item = flow && /^(\d+)\.\s+\*\*([^*]+?):?\*\*/.exec(line);
      if (item) { lanes.push({ key: `P${item[1]}`, title: item[2].replace(/\s*\([^)]*\)\s*$/, '').trim() }); continue; }
      if (h) {
        const m = /^([SP]\d+)(?:\s*[:\u2014\u2013-]\s+|\s+|$)(.*)$/.exec(h[1].trim());
        const fin = /^Finish\b/.test(h[1].trim());
        if (!m && !fin) { cur = null; continue; }
        const key = m ? m[1] : 'F';
        const rawTitle = m ? (m[2] || m[1]) : 'Finish';
        for (const g of rawTitle.matchAll(/\b(G[\w.-]+)/g)) gates[g[1].replace(/[.,]$/, '')] = key;
        const title = rawTitle.replace(/\s*\([^)]*\)\s*$/, '').trim();
        cur = lanes.find((l) => l.key === key) ?? (lanes.push({ key, title }), lanes.at(-1));
        continue;
      }
      const n = cur && /^(\d+)\.\s/.exec(line);
      if (n) steps[n[1]] = cur.key;
      const g = cur && /^\s*[-*]\s+\*\*(G[\w.-]*\w)\b/.exec(line);
      if (g) itemGates.push([g[1], cur.key]);
    }
    if (!Object.keys(steps).length) for (const [id, key] of itemGates) gates[id] ??= key;
    // A ledger written before plan 085 names steps S<n> of the old numbered list: they keep their lane from the frozen index.
    if (!Object.keys(steps).length) for (const [n, key] of Object.entries(LEGACY[pb] ?? {})) if (lanes.some((l) => l.key === key)) steps[n] = key;
    if (lanes.length) out[pb] = { lanes, steps, gates };
  }
  return out;
}

/** The lane of a ledger step or gate ID within a playbook's phases (phasesOf); previous is the lane of the event
 *  before it. Exact lane key, then a gate its heading names, then `S<n>` through the numbered steps, then the
 *  `S0.`/`P1.` prefix of a phase-qualified step; Finish for F or END; else the previous lane. Without phases: the ID's
 *  own S/P prefix. */
export function laneOf(id, previous, phases) {
  const s = String(id ?? '');
  if (/^(?:F\b|END|Finish)/i.test(s)) return 'F';
  if (phases) {
    if (phases.lanes.some((l) => l.key === s)) return s;
    if (phases.gates[s]) return phases.gates[s];
    const flat = /^S(\d+)$/.exec(s);
    if (flat && phases.steps[flat[1]]) return phases.steps[flat[1]];
    const pre = /^([SP]\d+)\./.exec(s);
    if (pre && phases.lanes.some((l) => l.key === pre[1])) return pre[1];
    if (/^G/.test(s)) return previous ?? phases.lanes[0]?.key ?? 'S0';
    if (pre) return pre[1];
    return previous ?? phases.lanes[0]?.key ?? 'S0';
  }
  const m = /^([SP]\d+)/.exec(s);
  return m ? m[1] : previous ?? 'S0';
}

/** The playbooks the owner can start (plan 025): name and the first sentence of the description in each SKILL.md's
 *  frontmatter, folded (`>-`) or on one line. */
export function playbooksOf(core) {
  const root = path.join(core, 'playbooks');
  return subdirs(root).flatMap((pb) => {
    let text;
    try { text = fs.readFileSync(path.join(root, pb, 'SKILL.md'), 'utf8'); } catch { return []; }
    const head = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? '';
    const name = /^name:\s*(.+)$/m.exec(head)?.[1]?.trim();
    const desc = /^description:\s*(?:>-?\s*\r?\n\s+)?(.+)$/m.exec(head)?.[1]?.trim().replace(/^"|"$/g, '') ?? '';
    return name ? [{ name, summary: /^.*?[.!?](?=\s|$)/.exec(desc)?.[0] ?? desc }] : [];
  }).sort((a, b) => a.name.localeCompare(b.name));
}

/** A plan's title from its heading, up to the colon. */
function titleOfHead(head) {
  const text = head.replace(/^#+\s*/, '').replace(/^Plan\s+/i, '').trim();
  const numbered = /^(\d+)\s*[:—-]\s*(.*)$/.exec(text); // "012: one artifact contract …" → "012 one artifact contract …"
  return (numbered ? `${numbered[1]} ${numbered[2].split(':')[0]}` : text.split(':')[0]).trim();
}

/** Core plans: changes/<NNN-slug>/plan.md, titled by its first heading up to the colon. */
export function planTitles(core) {
  return subdirs(path.join(core, 'changes')).flatMap((id) => {
    let head = '';
    try { head = fs.readFileSync(path.join(core, 'changes', id, 'plan.md'), 'utf8').split(/\r?\n/, 1)[0]; } catch { return []; }
    const title = titleOfHead(head);
    return title ? [{ id, num: id.split('-')[0], title }] : [];
  });
}

const PLAN_TITLE_MAX = 160;
const PLAN_STATUS_MAX = 80;
const PLAN_HEAD_LINES = 30;
// The redaction takes a date for a phone number, and a plan's date is no personal data: only the text around it is judged.
const redactAroundDates = (s) => s.split(/(\b\d{4}-\d{2}-\d{2}\b)/).map((part, i) => (i % 2 ? part : redactText(part))).join('');
const tidy = (v, max) => { const t = redactAroundDates(String(v).replace(/\s+/g, ' ').trim()); return t.length > max ? `${t.slice(0, max - 1)}…` : t; };

/** What a plan's status line says of its progress. No shape is enforced on those lines, so words that are not a known
 *  start (slices done, phases done) mean it is under way, and no line says nothing: work on it decides (plan 032). */
export function categoryOf(status, { archived = false } = {}) {
  if (archived) return 'done';
  const s = String(status ?? '').trim();
  if (!s || /^(proposed|draft|approved)\b/i.test(s)) return 'todo';
  return /^(done|closed|complete|completed|shipped|merged|superseded|abandoned|cancelled|canceled)\b/i.test(s) ? 'done' : 'doing';
}

/** The plans of a repository as its task list (plan 032): one per folder of `dirs`, its `archive/` included. Only the
 *  title and status line leave the file, never its body. A repeated number keeps its folder in the id. */
export function planTasks(root, dirs = ['changes']) {
  const out = [];
  const seen = new Set();
  const add = (rel, folder, archived) => {
    let lines = [];
    try { lines = fs.readFileSync(path.join(root, rel, 'plan.md'), 'utf8').split(/\r?\n/, PLAN_HEAD_LINES); } catch { /* a folder with no plan.md is still a task */ }
    const heading = lines.find((l) => /^#\s/.test(l));
    const status = lines.map((l) => /^\W*status\s*\**\s*:\s*\**\s*(.+)$/i.exec(l)?.[1]).find(Boolean) ?? null;
    const n = /^(\d+)-/.exec(folder)?.[1];
    const id = n && !seen.has(`plan-${n}`) ? `plan-${n}` : `plan-${folder}`;
    seen.add(id);
    out.push({ id, title: tidy((heading && titleOfHead(heading)) || folder.replaceAll('-', ' '), PLAN_TITLE_MAX).replaceAll(' · ', ' · '), status: status ? tidy(status, PLAN_STATUS_MAX) : null,
      category: categoryOf(status, { archived }), path: `${rel}${lines.length ? '/plan.md' : ''}` });
  };
  for (const dir of dirs) {
    const base = path.join(root, dir);
    for (const f of subdirs(base).sort()) if (f !== 'archive') add(`${dir}/${f}`, f, false);
    for (const f of subdirs(path.join(base, 'archive')).sort()) add(`${dir}/archive/${f}`, f, true);
  }
  return out;
}

// What Core says: the phases of each playbook (its SKILL.md headings) and the titles of the change plans.
import fs from 'node:fs';
import path from 'node:path';
import { num, subdirs } from './read.mjs';

/** Phases per playbook from playbooks/<playbook>/SKILL.md, the file that numbers the steps: each `## S0 …`,
 *  `## P1 …` or `## Finish` heading is a lane (key F for Finish); the numbered steps under it and the gate IDs its
 *  heading names, `(G1, or G-REPRO)`, belong to it. Other `##` sections (bindings, exits) are no lane.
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
    for (const line of text.split(/\r?\n/)) {
      const h = /^##\s+(.*)$/.exec(line);
      if (h) {
        const m = /^([SP]\d+)\s+(.*)$/.exec(h[1].trim());
        const fin = /^Finish\b/.test(h[1].trim());
        if (!m && !fin) { cur = null; continue; }
        const key = m ? m[1] : 'F';
        const rawTitle = m ? m[2] : 'Finish';
        for (const g of rawTitle.matchAll(/\b(G[\w.-]+)/g)) gates[g[1].replace(/[.,]$/, '')] = key;
        const title = rawTitle.replace(/\s*\([^)]*\)\s*$/, '').trim();
        cur = lanes.find((l) => l.key === key) ?? (lanes.push({ key, title }), lanes.at(-1));
        continue;
      }
      const n = cur && /^(\d+)\.\s/.exec(line);
      if (n) steps[n[1]] = cur.key;
    }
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

/** Core plans: changes/<NNN-slug>/plan.md, titled by its first heading up to the colon. */
export function planTitles(core) {
  return subdirs(path.join(core, 'changes')).flatMap((id) => {
    let head = '';
    try { head = fs.readFileSync(path.join(core, 'changes', id, 'plan.md'), 'utf8').split(/\r?\n/, 1)[0]; } catch { return []; }
    const text = head.replace(/^#+\s*/, '').replace(/^Plan\s+/i, '').trim();
    const numbered = /^(\d+)\s*[:—-]\s*(.*)$/.exec(text); // "012: one artifact contract …" → "012 one artifact contract …"
    const title = (numbered ? `${numbered[1]} ${numbered[2].split(':')[0]}` : text.split(':')[0]).trim();
    return title ? [{ id, num: id.split('-')[0], title }] : [];
  });
}

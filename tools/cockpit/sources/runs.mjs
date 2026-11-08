// A playbook run folder: its state, ledger, files, the sheet it waits on, and its stage timeline.
import fs from 'node:fs';
import path from 'node:path';
import { parse as parseSubset } from '../../lib/yaml-subset.mjs';
import { CLOSED, WAITING } from '../shared/vocab.mjs';
import { laneOf } from './core.mjs';
import { FILES_MAX, arr, cached, str, subdirs } from './read.mjs';
import { subjectDirs } from './vault.mjs';
import { askErrors } from '../../run-state/ledger.mjs';

/** A valid ask, reduced to the fields the cockpit shows. */
const askOf = (a) => ({ kind: a.kind, question: a.question.trim(), items: (a.items ?? []).map((i) => ({ n: i.n, title: i.title.trim(),
  choices: i.choices.map((c) => ({ letter: c.letter, text: c.text.trim() })), ...(i.recommended ? { recommended: i.recommended } : {}) })) });

export function listFiles(dir) {
  const out = [];
  const walk = (d, rel) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (out.length >= FILES_MAX) return;
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isSymbolicLink()) continue; // a link may point outside the run; never listed, never served
      if (e.isDirectory()) walk(path.join(d, e.name), r); else if (e.isFile()) out.push(r);
    }
  };
  try { walk(dir, ''); } catch { /* unreadable */ }
  return out.sort();
}

/** Run folders: <subject folder>/runs/<run>/. */
export function runDirs(vault) {
  return subjectDirs(vault).flatMap(({ project, subject, dir }) => subdirs(path.join(dir, 'runs')).map((r) => ({ dir: path.join(dir, 'runs', r), project, subject, folder: r })));
}

// The sheets a playbook writes, in the order a waiting run most likely waits on them (plan 012 will fix one name each).
export const SHEETS = ['sheets/go-ahead.md', 'plan.md', 'repro-sheet.md', 'handoff-sheet.md', 'findings-sheet.md', 'review-sheet.md', 'plan-sheet.md', 'feedback-sheet.md', 'ship/sheet.md', 'final/sheet.md'];
export const inRun = (dir, rel) => { const f = path.join(dir, ...String(rel).split('/')); return !rel.includes('..') && fs.existsSync(f) && fs.statSync(f).isFile() ? f : null; };

/** The sheet a waiting run waits on: its title, numbered choices (top-level `1.` lines, after a "Choices" line when
 *  there is one) and its "Answer …" line. Candidates first, then the usual sheet names. */
export function sheetOf(dir, candidates, cache) {
  const rel = [...candidates.filter(Boolean), ...SHEETS].find((c) => inRun(dir, c));
  if (!rel) return { sheet_file: null, sheet_title: null, items: [], answer_hint: null };
  const r = cached(cache, inRun(dir, rel), (text) => {
    const lines = text.split(/\r?\n/);
    const start = lines.findIndex((l) => /^(Choices|Decisions|Items|Questions)\b/i.test(l.trim()));
    const items = lines.slice(start >= 0 ? start : 0).filter((l) => /^\d+[.)]\s+\S/.test(l)).slice(0, 12).map((l) => (l.length > 320 ? `${l.slice(0, 319)}…` : l));
    const hint = lines.find((l) => /^Answer\b/.test(l.trim()));
    return { title: (lines.find((l) => /^#\s/.test(l)) ?? '').replace(/^#+\s*/, '').trim() || null, items, hint: hint ? hint.trim().slice(0, 320) : null };
  });
  const v = r.value ?? { title: null, items: [], hint: null };
  return { sheet_file: rel, sheet_title: v.title, items: v.items, answer_hint: v.hint };
}

/** A run's ticket title: the `Summary:` line of its intake.md (the tracker's own title), else none. */
export function intakeTitle(dir, cache) {
  const f = inRun(dir, 'intake.md');
  if (!f) return null;
  const r = cached(cache, f, (text) => { const m = /^Summary:\s*(.+)$/m.exec(text); return m ? m[1].trim().slice(0, 200) : null; });
  return r.value ?? null;
}

/** The stage timeline of a run: per phase, its first and last event, the steps and gates in it, and a status:
 *  done, current, waiting (for the owner), failed (its last gate failed), blocked, skipped (passed without a step) or
 *  upcoming. A closed run has every reached phase done. */
export function phaseSpans(lanes, marks, status, waiting) {
  const cur = lanes.findIndex((l) => l.key === marks.at(-1)?.lane);
  const closed = CLOSED.has(status);
  return lanes.map((l, i) => {
    const ms_ = marks.filter((m) => m.lane === l.key && m.ts);
    const gates = ms_.filter((m) => m.kind === 'gate').map((m) => ({ id: m.label, result: m.result ?? null, ts: m.ts }));
    const times = ms_.map((m) => m.ts).sort();
    let st;
    if (closed) st = ms_.length ? 'done' : 'skipped';
    else if (i < cur) st = ms_.length ? 'done' : 'skipped';
    else if (i > cur || cur < 0) st = 'upcoming';
    else st = waiting ? 'waiting' : status === 'blocked' ? 'blocked' : gates.at(-1)?.result === 'fail' ? 'failed' : 'current';
    return { key: l.key, title: l.title, status: st, start: times[0] ?? null, end: times.at(-1) ?? null, steps: ms_.filter((m) => m.kind === 'step').length, gates, events: ms_.length };
  });
}

export function readRun(loc, { cache, phases, skipped }) {
  const stateFile = path.join(loc.dir, 'state.yaml');
  const base = { id: `${loc.project}/${loc.subject}/${loc.folder}`, project: loc.project, subject: loc.subject, folder: loc.folder, dir: loc.dir, files: listFiles(loc.dir), sessions: [], problems: [] };
  if (!fs.existsSync(stateFile)) {
    const playbook = /(bug-resolution|feature-development|pr-review|pr-feedback|doc-audit|ticket-tester)/.exec(loc.folder)?.[1] ?? null;
    return { ...base, legacy: true, playbook, status: 'legacy', title: intakeTitle(loc.dir, cache), events: [], evidence: [], timeline: { lanes: [], marks: [] }, waiting: null };
  }
  const st = cached(cache, stateFile, (t) => parseSubset(t));
  if (st.err) { skipped.push({ file: stateFile, error: st.err }); return null; }
  const s = st.value;
  const ledgerFile = path.join(loc.dir, 'ledger.jsonl');
  const lg = fs.existsSync(ledgerFile) ? cached(cache, ledgerFile, (t) => {
    const ev = []; const bad = [];
    t.split('\n').forEach((l, i) => { if (!l.trim()) return; try { ev.push(JSON.parse(l)); } catch { bad.push(`ledger line ${i + 1} is not JSON`); } });
    return { ev, bad };
  }) : { value: { ev: [], bad: [] } };
  if (lg.err) skipped.push({ file: ledgerFile, error: lg.err });
  const events = (lg.value?.ev ?? []).filter((e) => e && typeof e === 'object');
  const problems = [...(lg.value?.bad ?? [])];
  for (const e of events) if (e.kind === 'evidence' && e.artifact && !/^[a-z]+:/i.test(e.artifact) && !fs.existsSync(path.join(loc.dir, ...String(e.artifact).split('/')))) problems.push(`evidence ${e.id} cites ${e.artifact}, which does not exist`);

  const ph = phases[s.playbook] ?? null;
  const lanes = ph ? ph.lanes.map((l) => ({ ...l })) : [];
  const marks = [];
  let lane = lanes[0]?.key;
  for (const e of events) {
    if (e.kind === 'step') { lane = laneOf(e.step, lane, ph); marks.push({ ts: e.ts, kind: 'step', lane, label: e.step, detail: e.result }); }
    else if (e.kind === 'gate') { lane = laneOf(e.id, lane, ph); marks.push({ ts: e.ts, kind: 'gate', lane, label: e.id, result: e.result, detail: e.evidence }); }
    // The owner's own words and process commands stay in the ledger (CKP-NFR-05); the page gets what and when.
    else if (e.kind === 'answer') marks.push({ ts: e.ts, kind: 'answer', lane, label: `your answer: ${e.sheet} item ${e.item}` });
    else if (e.kind === 'side_effect') marks.push({ ts: e.ts, kind: 'side_effect', lane, label: e.action, detail: e.target });
    else if (e.kind === 'review') marks.push({ ts: e.ts, kind: 'review', lane, label: `review r${e.round}`, result: e.result, detail: `C${e.critical} H${e.high} M${e.medium} L${e.low}` });
    else if (e.kind === 'process') marks.push({ ts: e.ts, kind: 'process', lane, label: `process ${e.event} (${e.pid ?? e.task_id})` });
  }
  // Lanes the PRD does not name (a playbook without a PRD, or an unexpected prefix) are added in order of use.
  for (const m of marks) if (m.lane && !lanes.some((l) => l.key === m.lane)) lanes.push({ key: m.lane, title: m.lane });

  // Processes started and not stopped (R-OPS-01).
  let running = [];
  for (const e of events.filter((x) => x.kind === 'process')) {
    const same = (p) => (e.pid !== undefined && p.pid === e.pid) || (e.task_id !== undefined && p.task_id === e.task_id);
    if (e.event === 'started') running.push(e); else if (e.event === 'stopped') running = running.filter((p) => !same(p));
  }
  const lastGate = [...events].reverse().find((e) => e.kind === 'gate');
  const status = String(s.status ?? 'unknown');
  // `sheet` on a human gate line comes with plan 012 (RUN-ART); absent, the sheet is the file handoff.open names, or
  // the first sheet the run folder holds. Its numbered choices and its "Answer like …" line say what the owner owes.
  const open = arr(s.handoff?.open).map(String);
  // Plan 024: a gate the ledger shows waiting, with no answer line after it, waits even when state.yaml lags behind (a
  // run that stopped at its ship sheet without rewriting its state); `state_behind` lets the page say so.
  // By line position, not time: the ledger is append-only, and an answer in the same second or without a time still counts.
  const answeredAfter = (g) => events.slice(events.lastIndexOf(g) + 1).some((e) => e.kind === 'answer');
  const ledgerWaits = lastGate?.result === 'waiting' && !CLOSED.has(status) && !answeredAfter(lastGate);
  const stateBehind = Boolean(ledgerWaits && !WAITING.has(status));
  const waiting = WAITING.has(status) || ledgerWaits ? { gate: lastGate?.result === 'waiting' ? lastGate.id : (s.next ?? null), sheet: lastGate?.result === 'waiting' ? str(lastGate.sheet) : null, since: lastGate?.result === 'waiting' ? lastGate.ts : s.updated ?? null, open } : null;
  // Plan 012 (RUN-ART): `sheet` is a kind whose file is sheets/<kind>.md; an exception stop (X-INFO, X-SCOPE, …) has no
  // file and asks in handoff.open.
  const kindFile = (k) => (!k ? null : /\.md$/.test(k) ? k : `sheets/${k}.md`);
  // Plan 023 slice 6: the gate's structured ask (run contract §4), kept only when the contract's own check passes.
  if (waiting) waiting.ask = lastGate?.result === 'waiting' && lastGate.ask && !askErrors(lastGate).length ? askOf(lastGate.ask) : null;
  if (waiting && /^X-/.test(waiting.sheet ?? '')) Object.assign(waiting, { sheet_file: null, sheet_title: null, items: [], answer_hint: null });
  else if (waiting) Object.assign(waiting, sheetOf(loc.dir, [kindFile(waiting.sheet), ...open.flatMap((o) => [...o.matchAll(/([\w./-]+\.md)\b/g)].map((m) => m[1]))], cache));
  return {
    ...base, legacy: false,
    playbook: s.playbook ?? null, run: s.run ?? null, status, next: s.next ?? null, route: s.route ?? null,
    title: intakeTitle(loc.dir, cache),
    started: s.started ?? events[0]?.ts ?? null, updated: s.updated ?? events.at(-1)?.ts ?? null,
    estimate_min: s.estimate_min ?? null, elapsed_min: s.elapsed_min ?? null, stop_at_min: s.stop_at_min ?? null,
    slice: s.slice ?? null, progress: s.progress ?? null,
    repos: Object.entries(s.repos ?? {}).map(([key, r]) => ({ key, branch: r?.branch ?? null, base: r?.base ?? null, worktree: r?.worktree ?? null })),
    handoff: s.handoff ?? null,
    events, problems, running: running.map((p) => ({ pid: p.pid ?? null, task_id: p.task_id ?? null, ts: p.ts ?? null })),
    evidence: events.filter((e) => e.kind === 'evidence').map((e) => ({ id: e.id, claim: e.claim, status: e.status, artifact: e.artifact, ts: e.ts })),
    side_effects: events.filter((e) => e.kind === 'side_effect').map((e) => ({ action: e.action, target: e.target, ts: e.ts })),
    reviews: events.filter((e) => e.kind === 'review').map((e) => ({ round: e.round, critical: e.critical, high: e.high, result: e.result, ts: e.ts })),
    timeline: { lanes, marks, phases: phaseSpans(lanes, marks, status, waiting) },
    waiting, state_behind: stateBehind,
    session_ids: [...new Set(events.map((e) => e.session).filter(Boolean).map(String))],
  };
}

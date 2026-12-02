// Plan 069 slice 1: replay derive.mjs over the runs of the derived metrics lines and compare what it derives with what
// the runs authored (metric M4), and count the ledger lines a checkpoint makes unnecessary (M3). Read-only.
//   node replay.mjs <Vault> <transcripts dir> <out.json>
import fs from 'node:fs';
import path from 'node:path';
import { deriveFacts, transcriptSlice } from '../../../tools/run-state/derive.mjs';
import { readLedger } from '../../../tools/run-state/ledger.mjs';
import { findSessionFile, verbatimFound } from '../../../tools/lib/owner-words.mjs';

const [vault, txDir, out] = process.argv.slice(2);
const ms = (t) => Date.parse(t);
const PAD = 3 * 60000;
const words = (s) => new Set(String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, ' ').split(/\s+/).filter((w) => w.length > 2));
const jaccard = (a, b) => { const A = words(a); const B = words(b); if (!A.size || !B.size) return 0; let n = 0; for (const w of A) if (B.has(w)) n++; return n / (A.size + B.size - n); };
const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
const tally = () => ({ authored: 0, matched: 0 });
const T = { answers: tally(), answerTurns: tally(), tasks: tally(), dispatches: tally(), briefs: tally(), sheets: tally(), outward: tally(), finalMessage: tally(), reportIds: tally() };
const S = { runs: 0, lines: 0, perRun: [], cut: { answerDup: 0, taskProcess: 0, pidProcess: 0, snap: 0, stepWithEvidence: 0, learning: 0 } };
const missing = [];

const runs = [];
for (const proj of ['a', 'c']) {
  const dir = path.join(vault, 'projects', proj, 'metrics', 'runs');
  let files = []; try { files = fs.readdirSync(dir).filter((f) => /^\d{4}-\d{2}\.jsonl$/.test(f)); } catch { continue; }
  for (const f of files) for (const l of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) { try { const r = JSON.parse(l); if (r.v === 1) runs.push(r.run); } catch { /* skip */ } }
}

for (const rel of runs) {
  const dir = path.join(vault, 'projects', rel);
  let entries; try { entries = readLedger(dir).entries; } catch { continue; }
  const win = new Map();
  for (const e of entries) { const t = ms(e.ts); if (!e.session || Number.isNaN(t)) continue; const w = win.get(e.session) ?? [Infinity, -Infinity]; win.set(e.session, [Math.min(w[0], t), Math.max(w[1], t)]); }
  const recs = [];
  for (const [id, [lo, hi]] of win) {
    const f = findSessionFile(txDir, id); if (!f) { missing.push(`${rel} ${id.slice(0, 8)}`); continue; }
    for (const r of transcriptSlice(f, 0).records) { const t = ms(r.timestamp); if (t >= lo - PAD && t <= hi + PAD) recs.push(r); }
  }
  if (!recs.length) continue;
  recs.sort((a, b) => ms(a.timestamp) - ms(b.timestamp));
  const facts = deriveFacts(recs);
  S.runs++; S.lines += entries.length; S.perRun.push(entries.length);

  // Answers: each authored owner answer found in a derived owner turn; and each distinct turn behind them.
  const seen = new Set();
  for (const e of entries.filter((x) => x.kind === 'answer' && x.standing !== true && x.assumed !== true)) {
    T.answers.authored++; if (verbatimFound(e.verbatim, facts.owner.map((o) => ({ ts: o.at, text: o.text })))) T.answers.matched++;
    const k = `${String(e.ts).slice(0, 16)}|${e.verbatim}`; if (seen.has(k)) S.cut.answerDup++; seen.add(k);
  }
  // Background tasks: authored process lines naming a task_id; pid lines stay authored.
  for (const e of entries.filter((x) => x.kind === 'process')) {
    if (e.task_id) { S.cut.taskProcess++; if (e.event === 'started') { T.tasks.authored++; if (facts.tasks.some((t) => t.task_id === e.task_id)) T.tasks.matched++; } } else S.cut.pidProcess++;
  }
  // Dispatches: step lines naming an agent; briefs in subagents/ found in a derived prompt.
  const stepAgents = entries.filter((x) => x.kind === 'step' && x.agent).length;
  T.dispatches.authored += stepAgents; T.dispatches.matched += Math.min(stepAgents, facts.dispatches.length);
  let sub = []; try { sub = fs.readdirSync(path.join(dir, 'subagents')).filter((f) => /brief/i.test(f) && f.endsWith('.md')); } catch { /* none */ }
  for (const b of sub) { T.briefs.authored++; const text = read(path.join(dir, 'subagents', b)); if (facts.dispatches.some((d) => d.prompt.includes(b) || jaccard(d.prompt, text) >= 0.5)) T.briefs.matched++; }
  // Sheets: the sheet file against the last assistant text before its waiting gate.
  for (const g of entries.filter((x) => x.kind === 'gate' && x.result === 'waiting' && x.sheet)) {
    const text = read(path.join(dir, 'sheets', `${g.sheet}.md`)); if (!text) continue;
    T.sheets.authored++;
    const at = ms(g.ts); const before = deriveFacts(recs.filter((r) => ms(r.timestamp) <= at + 60000)).lastText;
    if (before && jaccard(before.text, text) >= 0.6) T.sheets.matched++;
  }
  // Outward: authored commit, push and PR lines against derived commands of that action within 15 minutes before.
  for (const e of entries.filter((x) => x.kind === 'side_effect' && ['commit', 'push', 'pr'].includes(x.action))) {
    T.outward.authored++; const t = ms(e.ts);
    if (facts.outward.some((o) => o.action === e.action && ms(o.at) <= t + 60000 && ms(o.at) >= t - 15 * 60000)) T.outward.matched++;
  }
  // Final message and report (decision D6): the printed text, and the report's IDs covered by final message + ledger.
  const fm = read(path.join(dir, 'final-message.md'));
  if (fm) { T.finalMessage.authored++; const texts = recs.filter((r) => r.type === 'assistant' && !r.isSidechain).flatMap((r) => (Array.isArray(r.message?.content) ? r.message.content : []).filter((b) => b?.type === 'text').map((b) => b.text)); if (texts.some((x) => jaccard(x, fm) >= 0.6)) T.finalMessage.matched++; }
  const rep = read(path.join(dir, 'report.md'));
  if (rep) {
    const ids = new Set(rep.match(/\b(?:E|AC|F|Q)-[A-Za-z0-9-]+\b/g) ?? []);
    const known = new Set([...(fm ?? '').matchAll(/\b(?:E|AC|F|Q)-[A-Za-z0-9-]+\b/g)].map((m) => m[0]));
    for (const e of entries) { if (e.id) known.add(e.id); if (e.kind === 'gate') known.add(`E-${e.id}`); if (e.kind === 'step') known.add(`E-${e.step}`); }
    for (const id of ids) { T.reportIds.authored++; if (known.has(id) || [...known].some((k) => id.startsWith(`${k}-`))) T.reportIds.matched++; }
  }
  // Lines a checkpoint makes unnecessary.
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (e.kind === 'evidence' && /-snap$/.test(e.id ?? '')) S.cut.snap++;
    if (e.kind === 'learning') S.cut.learning++;
    if (e.kind === 'step' && entries.slice(Math.max(0, i - 6), i).some((x) => x.kind === 'evidence' && String(x.id ?? '').startsWith(`E-${e.step}`))) S.cut.stepWithEvidence++;
  }
}

const rate = (x) => ({ ...x, rate: x.authored ? Math.round((1000 * x.matched) / x.authored) / 10 : null });
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
const cutTotal = Object.values(S.cut).reduce((n, v) => n + v, 0) - S.cut.pidProcess;
const result = {
  runs: S.runs, transcripts_missing: missing.length, ledger_lines: S.lines, lines_per_run_median: med(S.perRun),
  match: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, rate(v)])),
  cut: S.cut, cut_share: Math.round((1000 * cutTotal) / S.lines) / 10,
};
fs.writeFileSync(out, `${JSON.stringify(result, null, 2)}\n`);
console.log(JSON.stringify(result, null, 1));

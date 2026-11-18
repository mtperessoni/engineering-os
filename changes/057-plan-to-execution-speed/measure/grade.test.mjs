// Offline test of grade.mjs on a tiny synthetic Vault tickets folder and transcripts folder built in a temp dir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { grade, format } from './grade.mjs';

const T0 = Date.parse('2026-11-10T10:00:00Z');
const at = (min) => new Date(T0 + min * 60000).toISOString();
const put = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
const jsonl = (rows) => rows.map((r) => JSON.stringify(r)).join('\n') + '\n';
const OPUS = 'claude-opus-5-5', UNPRICED = 'claude-unpriced-9';
const usage = { input_tokens: 1000, output_tokens: 1000, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };

// A thread: [minute, kind, payload]. kind: human | call (tool_use, result one tenth of a minute later) | say.
function thread(model, steps) {
  const rows = []; let n = 0;
  for (const [m, kind, p] of steps) {
    n++;
    if (kind === 'human') { rows.push({ type: 'user', timestamp: at(m), message: { content: p } }); continue; }
    const id = 'msg' + n; const content = kind === 'call' ? [{ type: 'tool_use', id: 'tu' + n, name: p.name, input: p.input }] : [{ type: 'text', text: 'ok' }];
    rows.push({ type: 'assistant', timestamp: at(m), message: { id, model, usage, content } });
    if (kind === 'call') rows.push({ type: 'user', timestamp: at(m + 0.1), message: { content: [{ type: 'tool_result', tool_use_id: 'tu' + n, content: 'ok' }] } });
  }
  return jsonl(rows);
}

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'grade-'));
  const tickets = path.join(root, 'tickets'), tx = path.join(root, 'projects');
  const wt = 'C:/work/tree';
  // ---- feature run, session F1 ----
  const fr = path.join(tickets, 'T-1', 'runs', 'feature-development-r1');
  put(path.join(fr, 'state.yaml'), `playbook: "feature-development"\nupdated: "${at(60)}"\nrepos:\n  fe:\n    worktree: "${wt}"\n`);
  put(path.join(fr, 'ledger.jsonl'), jsonl([
    { ts: at(1), kind: 'step', step: 'S1', session: 'F1' },
    { ts: at(5), kind: 'gate', id: 'G1.9', result: 'waiting', session: 'F1' },
    { ts: at(10), kind: 'gate', id: 'G1.9', result: 'pass', session: 'F1' },
    { ts: at(18), kind: 'review', round: 1, critical: 1, high: 0, medium: 2, low: 0, session: 'F1' },
    { ts: at(19), kind: 'review', round: 2, critical: 0, high: 0, medium: 0, low: 1, session: 'F1' },
    { ts: at(20), kind: 'gate', id: 'G-ASK', result: 'waiting', session: 'F1' },
    { ts: at(25), kind: 'gate', id: 'G-VALIDATE', result: 'pass', session: 'F1' },
    { ts: at(40), kind: 'gate', id: 'G3.4', result: 'pass', evidence: 'verification/ac-matrix.md', session: 'F1' },
    { ts: at(45), kind: 'gate', id: 'G4.4', result: 'waiting', session: 'F1' },
  ]));
  put(path.join(fr, 'work', 'impact-map.txt'), 'Change apps/web/src/a.ts to add the flag.\n');
  put(path.join(fr, 'verification', 'ac-matrix.md'), '# matrix\n\n| AC | Method | Status |\n|---|---|---|\n| AC-1 | e2e | confirmed |\n| AC-2 | unit | confirmed |\n| AC-3 | unit | probable: unit only |\n| R-1 | regression | confirmed |\n| 1.1 | unit | confirmed |\n');
  put(path.join(tx, 'proj', 'F1.jsonl'), thread(OPUS, [
    [0, 'human', 'build the story'],
    [1, 'call', { name: 'Agent', input: { description: 'map the impact' } }],
    [4, 'say'],
    [11, 'call', { name: 'Read', input: { file_path: `${wt}/apps/web/src/a.ts` } }],
    [12, 'call', { name: 'Read', input: { file_path: `${wt}/apps/web/src/b.ts` } }],
    [13, 'call', { name: 'Bash', input: { command: `cat ${wt}/libs/x/c.ts` } }],
    [13.5, 'call', { name: 'Read', input: { file_path: `${wt}/apps/web/src/b.ts` } }],
    [14, 'call', { name: 'Edit', input: { file_path: `${wt}/apps/web/src/a.ts` } }],
    [15, 'call', { name: 'Read', input: { file_path: `${wt}/apps/web/src/d.ts` } }],
    [16, 'call', { name: 'Bash', input: { command: 'pnpm run test:e2e -- a.spec.ts' } }],
    [20.5, 'say'],
    [22, 'human', 'yes, go on'],
    [26, 'call', { name: 'Bash', input: { command: 'npx playwright install chromium' } }],
    [30, 'call', { name: 'Bash', input: { command: 'npx playwright test e2e/a.spec.ts' } }],
    [31, 'call', { name: 'Bash', input: { command: 'npx playwright test e2e/a.spec.ts --repeat-each 3' } }],
    [38, 'call', { name: 'Write', input: { file_path: `${fr.replace(/\\/g, '/')}/verification/ac-matrix.md`, content: '|' } }],
    [39, 'call', { name: 'PowerShell', input: { command: 'npx playwright test' } }],
    [44, 'say'],
  ]));
  put(path.join(tx, 'proj', 'F1', 'subagents', 'agent-m1.jsonl'), thread(UNPRICED, [[1.5, 'call', { name: 'Read', input: { file_path: `${wt}/apps/web/src/e.ts` } }], [3, 'say']]));
  put(path.join(tx, 'proj', 'F1', 'subagents', 'agent-m1.meta.json'), JSON.stringify({ description: 'map the impact' }));
  // Build in a subagent (plan 057): its reads count, and "tests" in its description does not make it a test subagent
  put(path.join(tx, 'proj', 'F1', 'subagents', 'agent-b1.jsonl'), thread(OPUS, [[11.2, 'call', { name: 'Read', input: { file_path: `${wt}/libs/y/f.ts` } }], [11.4, 'call', { name: 'Read', input: { file_path: `${wt}/apps/web/src/a.ts` } }], [11.6, 'say']]));
  put(path.join(tx, 'proj', 'F1', 'subagents', 'agent-b1.meta.json'), JSON.stringify({ description: 'build AC-1 with its failing tests' }));
  // ---- bug run, session B1: three investigators, two before the red G1 ----
  const br = path.join(tickets, 'T-2', 'runs', 'bug-resolution-r1');
  put(path.join(br, 'state.yaml'), `playbook: "bug-resolution"\nupdated: "${at(50)}"\n`);
  put(path.join(br, 'ledger.jsonl'), jsonl([
    { ts: at(1), kind: 'gate', id: 'G-PRE', result: 'pass', session: 'B1' },
    { ts: at(8), kind: 'answer', sheet: 'repro', item: '1', session: 'B1' },
    { ts: at(20), kind: 'gate', id: 'G1', result: 'pass', session: 'B1' },
    { ts: at(35), kind: 'gate', id: 'G2', result: 'pass', session: 'B1' },
    { ts: at(40), kind: 'gate', id: 'G4', result: 'pass', evidence: 'verification/ac-matrix.md', session: 'B1' },
  ]));
  put(path.join(br, 'verification', 'ac-matrix.md'), '## AC-1 the fix\nStatus: **confirmed**.\n');
  put(path.join(tx, 'proj', 'B1.jsonl'), thread(OPUS, [[0, 'human', 'fix the bug'], [1, 'call', { name: 'Agent', input: {} }], [41, 'say']]));
  for (const [id, s] of [['i1', 2], ['i2', 10], ['i3', 30]]) {
    put(path.join(tx, 'proj', 'B1', 'subagents', `agent-${id}.jsonl`), thread(OPUS, [[s, 'say'], [s + 3, 'say']]));
    put(path.join(tx, 'proj', 'B1', 'subagents', `agent-${id}.meta.json`), JSON.stringify({ description: 'investigate the bug' }));
  }
  // ---- an old run (before --since) and a run with no ledger ----
  put(path.join(tickets, 'T-3', 'runs', 'bug-resolution-r1', 'state.yaml'), `playbook: "bug-resolution"\nupdated: "2026-10-01T00:00:00Z"\n`);
  put(path.join(tickets, 'T-4', 'runs', 'bug-resolution-r1', 'state.yaml'), `playbook: "bug-resolution"\nupdated: "${at(50)}"\n`);
  return { root, tickets, tx };
}

test('grades a feature run: reads, questions, e2e split, review, AC share, unpriced model', { timeout: 10000 }, async () => {
  const { root, tickets, tx } = fixture();
  try {
    const g = await grade({ tickets, transcripts: tx, since: '2026-11-01' });
    const f = g.runs.find((r) => r.pb === 'feature');
    assert.ok(f, 'feature run graded');
    assert.deepEqual(f.unmappedReads.files.sort(), ['apps/web/src/b.ts', 'libs/x/c.ts', 'libs/y/f.ts']);
    assert.deepEqual(f.postPlanQuestions, ['G-ASK']);
    // the verification window opens at G-VALIDATE pass (minute 25): 16 is before it; 30, 31 and 39 are in it, 39 the final pass
    assert.deepEqual([f.e2e.before, f.e2e.inWindow, f.e2e.inMinusFinal], [1, 3, 2]);
    assert.deepEqual([f.review.rounds, f.review.criticalHigh], [2, 1]);
    // R-1 is not an acceptance item; 1.1 is, as a numbered row under the AC column
    assert.deepEqual([f.ac.rows, f.ac.confirmed], [4, 3]);
    assert.ok(f.ownerMin > 0, 'owner wait counted');
    assert.ok(f.phases.Tests.active > 0, 'Tests phase has active minutes');
    assert.equal(f.unpriced[UNPRICED].msgs, 2, 'unpriced model reported');
    assert.ok(f.cost > 0 && f.costByTier.opus > 0 && !f.costByTier.other, 'the unpriced model is not priced');
    const text = format(g);
    assert.match(text, /unpriced/);
    assert.equal(g.medians.feature.cost, null, 'no priced median while messages are unpriced and no price is assumed');
    assert.match(text, /no priced median/);
    assert.doesNotMatch(text, /NaN|undefined/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('grades a bug run: investigators before a red G1, AC under headings', { timeout: 10000 }, async () => {
  const { root, tickets, tx } = fixture();
  try {
    const g = await grade({ tickets, transcripts: tx, since: '2026-11-01' });
    const b = g.runs.find((r) => r.pb === 'bug');
    assert.equal(b.investigatorsBeforeRed, 1, 'one dispatched after the G-REPRO answer was the owner\'s call');
    assert.deepEqual([b.ac.rows, b.ac.confirmed], [1, 1]);
    assert.equal(b.postPlanQuestions.length, 0);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('selects runs by date and reports the skipped ones; an assumed price is labelled', { timeout: 10000 }, async () => {
  const { root, tickets, tx } = fixture();
  try {
    const g = await grade({ tickets, transcripts: tx, since: '2026-11-01', assume: [`${UNPRICED}=3,15,0.3`] });
    assert.equal(g.runs.length, 2, 'the old run is left out');
    assert.ok(g.skipped.some((s) => /T-4/.test(s.run) && /ledger/.test(s.why)), 'no-ledger run reported');
    const f = g.runs.find((r) => r.pb === 'feature');
    assert.ok(f.assumedCost > f.cost, 'assumed price adds the unpriced messages');
    assert.match(format(g), /assumed/);
    assert.ok(g.medians.feature && g.medians.bug, 'medians per playbook');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

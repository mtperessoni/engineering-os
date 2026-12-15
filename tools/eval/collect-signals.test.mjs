// Plan 077 slice 3 (M1, M2, M4): the derived line carries per-phase cost, refusal counts and the owner's unprompted turns.
// Offline: a temporary Vault, run folder and fake transcripts; nothing real is read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { deriveRun, writeRunLine, phaseBounds, phaseAt, refusalCounts } from './collect.mjs';

const T = { timeout: 20000 };
const at = (hh, mm, ss = 0) => `2026-11-02T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}.000Z`;
const gate = (ts, id, result = 'pass', more = {}) => ({ ts, kind: 'gate', id, result, ...more });

test('phaseBounds: each playbook\'s phases are the windows between its gates\' first passes; an absent gate leaves its phase empty', T, () => {
  // feature-development: plan (to G1.9), build-review (to the last review line, or G-VALIDATE when a choice was asked), tests (to G3.4), ship (to G4.4), finish (to G-DOD)
  const fd = [gate(at(10, 10), 'G1.9'), { ts: at(10, 25), kind: 'review', round: 1 }, gate(at(10, 30), 'G3.4'), gate(at(10, 30), 'G3.4'), gate(at(10, 50), 'G4.4'), gate(at(11, 0), 'G-DOD')];
  const b = phaseBounds(fd, 'feature-development');
  assert.deepEqual(b.names, ['plan', 'build-review', 'tests', 'ship', 'finish', 'after']);
  const ph = (t) => phaseAt(b, Date.parse(t));
  assert.equal(ph(at(10, 5)), 'plan');
  assert.equal(ph(at(10, 10)), 'plan');
  assert.equal(ph(at(10, 20)), 'build-review', 'build and review run between the plan gate and the last review line');
  assert.equal(ph(at(10, 28)), 'tests');
  assert.equal(ph(at(10, 40)), 'ship', 'the ship sheet is G3.4 to G4.4');
  assert.equal(ph(at(10, 55)), 'finish');
  assert.equal(ph(at(12, 0)), 'after');
  const noReview = phaseBounds([gate(at(10, 10), 'G1.9'), gate(at(10, 30), 'G3.4')], 'feature-development');
  assert.equal(phaseAt(noReview, Date.parse(at(10, 20))), 'tests', 'no review line and no G-VALIDATE: the build-review window is empty');
  const choice = phaseBounds([gate(at(10, 10), 'G1.9'), { ts: at(10, 25), kind: 'review', round: 1 }, gate(at(10, 29), 'G-VALIDATE'), gate(at(10, 40), 'G3.4')], 'feature-development');
  assert.equal(phaseAt(choice, Date.parse(at(10, 27))), 'build-review', 'a passed G-VALIDATE closes build-review after the review');
  assert.equal(phaseAt(choice, Date.parse(at(10, 35))), 'tests');
  // A waiting line is no boundary; only a pass is.
  assert.equal(phaseAt(phaseBounds([gate(at(10, 10), 'G1.9', 'waiting')], 'feature-development'), Date.parse(at(10, 20))), 'plan');
  const tt = phaseBounds([gate(at(10, 5), 'G-PLAN'), gate(at(10, 9), 'G-ASK'), gate(at(10, 20), 'G-BUILD'), gate(at(10, 40), 'G-AC'), gate(at(10, 50), 'G-REPORT')], 'ticket-tester');
  assert.deepEqual(tt.names, ['plan', 'build', 'ac', 'report', 'fix', 'green', 'finish', 'after']);
  assert.equal(phaseAt(tt, Date.parse(at(10, 7))), 'plan', 'G-PLAN and G-ASK are one phase, closed by the later of them');
  assert.equal(phaseAt(tt, Date.parse(at(10, 15))), 'build');
  assert.equal(phaseAt(tt, Date.parse(at(10, 45))), 'report');
  assert.equal(phaseAt(tt, Date.parse(at(10, 59))), 'fix', 'after the last gate passed, the next phase is the open one');
  // bug-resolution keeps its map: intake, repro, diagnosis, fix (until the first review line), review (until G4), ship.
  const br = phaseBounds([gate(at(10, 5), 'G-PRE'), gate(at(10, 15), 'G1'), gate(at(10, 25), 'G2'), { ts: at(10, 40), kind: 'review', round: 1 }, gate(at(10, 50), 'G4')], 'bug-resolution');
  assert.deepEqual(br.names, ['intake', 'repro', 'diagnosis', 'fix', 'review', 'ship']);
  assert.equal(phaseAt(br, Date.parse(at(10, 30))), 'fix');
  assert.equal(phaseAt(br, Date.parse(at(10, 45))), 'review');
  assert.equal(phaseBounds([], 'pr-review'), null, 'a playbook with no map has no phase cost');
});

test('a gate line written late closes its phase at the next line that is on time', T, () => {
  const entries = [gate(at(10, 10), 'G1.9'), { ts: at(10, 40), kind: 'step', step: 'S9' }, gate(at(10, 55), 'G3.4', 'pass', { late: true }), { ts: at(11, 0), kind: 'step', step: 'S10' }];
  const b = phaseBounds(entries, 'feature-development');
  assert.equal(phaseAt(b, Date.parse(at(10, 50))), 'tests', 'the late line is no time point: its phase closes at the next on-time line');
  assert.equal(phaseAt(b, Date.parse(at(11, 1))), 'ship');
});

function fixture({ withRefusals = true } = {}) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'signals-'));
  const projects = path.join(base, 'vault', 'projects');
  const dir = path.join(projects, 'p1', 'tickets', 'ABC-1', 'runs', 'feature-development-r1');
  fs.mkdirSync(path.join(dir, 'sheets'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'state.yaml'), 'playbook: "feature-development"\nsubject: "ABC-1"\nstatus: done\nstarted: "2026-11-02T10:00:00Z"\nupdated: "2026-11-02T11:00:00Z"\n');
  const L = (o) => JSON.stringify({ session: 's-1', ...o });
  fs.writeFileSync(path.join(dir, 'ledger.jsonl'), [
    L({ ts: at(10, 2), kind: 'step', step: 'S1' }),
    L(gate(at(10, 10), 'G1.9', 'waiting', { sheet: 'plan' })),
    L({ ts: at(10, 12), kind: 'answer', sheet: 'plan', item: '1', verbatim: 'go ahead with the plan as written' }),
    L(gate(at(10, 13), 'G1.9')),
    L({ ts: at(10, 20), kind: 'step', step: 'S5' }),
    L({ ts: at(10, 28), kind: 'review', round: 1, critical: 0, high: 0, medium: 0, low: 0, result: 'clean' }),
    L(gate(at(10, 30), 'G3.4')),
    L(gate(at(10, 50), 'G4.4')),
    L(gate(at(11, 0), 'G-DOD')),
  ].join('\n') + '\n');
  if (withRefusals) {
    fs.writeFileSync(path.join(dir, 'refusals.jsonl'), [
      { ts: at(10, 25), kind: 'gate', id: 'G3.4', check: 'proof', problem: 'AC-1: no test' },
      { ts: at(10, 26), kind: 'gate', id: 'G3.4', check: 'proof', problem: 'AC-2: no test' },
      { ts: at(10, 27), kind: 'answer', id: null, check: 'answer-verbatim', problem: 'its verbatim is in no owner turn' },
      'not json',
    ].map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join('\n') + '\n');
  }
  const tx = path.join(base, 'tx', 'c--repo');
  fs.mkdirSync(path.join(tx, 's-1', 'subagents'), { recursive: true });
  const A = (ts, id, usage, content = [{ type: 'text', text: 'x' }]) => JSON.stringify({ type: 'assistant', timestamp: ts, sessionId: 's-1', message: { id, model: 'claude-sonnet-5-5', usage, content } });
  const U = (ts, text) => JSON.stringify({ type: 'user', origin: { kind: 'human' }, timestamp: ts, message: { content: text } });
  fs.writeFileSync(path.join(tx, 's-1.jsonl'), [
    U(at(10, 0), 'build ABC-1'),
    A(at(10, 5), 'm1', { input_tokens: 10, output_tokens: 100, cache_read_input_tokens: 1000, cache_creation_input_tokens: 50 }),
    A(at(10, 5), 'm1', { input_tokens: 10, output_tokens: 100, cache_read_input_tokens: 1000, cache_creation_input_tokens: 50 }), // a second line of the same message
    U(at(10, 12), 'go ahead with the plan as written, please'),
    A(at(10, 20), 'm2', { input_tokens: 20, output_tokens: 200, cache_read_input_tokens: 3000, cache_creation_input_tokens: 100 }),
    U(at(10, 22), 'no, that is the wrong screen: use the other one'),
    A(at(10, 24), 'm3', { input_tokens: 40, output_tokens: 300, cache_read_input_tokens: 5000, cache_creation_input_tokens: 0 }),
    A(at(10, 45), 'm4', { input_tokens: 5, output_tokens: 50, cache_read_input_tokens: 9000, cache_creation_input_tokens: 10 }),
    U(at(12, 30), 'a turn long after the run ended'),
  ].join('\n') + '\n');
  // one subagent dispatched in the build phase (10:15), one in review (10:40); two types
  fs.writeFileSync(path.join(tx, 's-1', 'subagents', 'agent-a1.jsonl'), [
    A(at(10, 15), 'a1m1', { input_tokens: 1, output_tokens: 10, cache_read_input_tokens: 100, cache_creation_input_tokens: 5 }),
    A(at(10, 17), 'a1m2', { input_tokens: 2, output_tokens: 20, cache_read_input_tokens: 200, cache_creation_input_tokens: 0 }),
  ].join('\n') + '\n');
  fs.writeFileSync(path.join(tx, 's-1', 'subagents', 'agent-a1.meta.json'), JSON.stringify({ agentType: 'eos-executor' }));
  fs.writeFileSync(path.join(tx, 's-1', 'subagents', 'agent-a2.jsonl'), A(at(10, 40), 'a2m1', { input_tokens: 3, output_tokens: 30, cache_read_input_tokens: 300, cache_creation_input_tokens: 7 }) + '\n');
  fs.writeFileSync(path.join(tx, 's-1', 'subagents', 'agent-a2.meta.json'), JSON.stringify({ agentType: 'eos-reviewer' }));
  return { base, projects, dir, transcripts: path.join(base, 'tx') };
}
const derive = (f) => deriveRun({ projects: f.projects, project: 'p1', dir: f.dir, transcripts: f.transcripts });

test('M4: phase_cost gives each phase\'s main-thread calls, tokens by class, context and the subagents dispatched in it', T, () => {
  const f = fixture();
  try {
    const { phase_cost: pc } = derive(f);
    assert.deepEqual(Object.keys(pc.phases), ['plan', 'build-review', 'tests', 'ship', 'finish', 'after']);
    // plan: until G1.9 passes (10:13): m1 once (the message id is counted once)
    assert.equal(pc.phases.plan.calls, 1);
    assert.equal(pc.phases.plan.out, 100);
    assert.equal(pc.phases.plan.in, 10);
    assert.equal(pc.phases.plan.cache_read, 1000);
    assert.equal(pc.phases.plan.cache_write, 50);
    assert.equal(pc.phases.plan.ctx_max, 1060);
    assert.equal(pc.phases.plan.ctx_mean, 1060);
    // build-review: m2 (10:20) and m3 (10:24), until the review line (10:28); the executor dispatched at 10:15 is in this phase
    assert.equal(pc.phases['build-review'].calls, 2);
    assert.equal(pc.phases['build-review'].out, 500);
    assert.equal(pc.phases['build-review'].in, 60);
    assert.equal(pc.phases['build-review'].cache_read, 8000);
    assert.equal(pc.phases['build-review'].cache_write, 100);
    assert.equal(pc.phases['build-review'].ctx_max, 5040);
    assert.equal(pc.phases['build-review'].ctx_mean, Math.round((3120 + 5040) / 2));
    assert.deepEqual(pc.phases['build-review'].agents, { n: 1, calls: 2, in: 3, out: 30, cache_read: 300, cache_write: 5 });
    // ship: m4 (10:45), after G3.4 (10:30); the reviewer dispatched at 10:40
    assert.equal(pc.phases.ship.calls, 1);
    assert.equal(pc.phases.ship.ctx_max, 9015);
    assert.deepEqual(pc.phases.ship.agents, { n: 1, calls: 1, in: 3, out: 30, cache_read: 300, cache_write: 7 });
    assert.equal(pc.phases.tests.calls, 0, 'the tests window (review line to G3.4) holds no call in this fixture');
    assert.equal(typeof pc.phases['build-review'].minutes, 'number');
    // plan 095: what the phase spent its time on, kept because the split is lost with the transcript; three at most, each over half a minute
    for (const p of Object.values(pc.phases)) assert.ok(Array.isArray(p.top) && p.top.length <= 3 && p.top.every(([c, m]) => typeof c === 'string' && m >= 0.5), JSON.stringify(p.top));
    assert.deepEqual(pc.agent_types, {
      'eos-executor': { n: 1, calls: 2, in: 3, out: 30, cache_read: 300, cache_write: 5 },
      'eos-reviewer': { n: 1, calls: 1, in: 3, out: 30, cache_read: 300, cache_write: 7 },
    });
    // the sums agree with the line's own token total (main + agents, all classes)
    const all = Object.values(pc.phases).reduce((n, p) => n + p.in + p.out + p.cache_read + p.cache_write + p.agents.in + p.agents.out + p.agents.cache_read + p.agents.cache_write, 0);
    assert.equal(all, derive(f).tokens.total);
  } finally { fs.rmSync(f.base, { recursive: true, force: true }); }
});

test('M4: no transcript, or a playbook with no phase map, gives no phase cost (unknown, never zero)', T, () => {
  const f = fixture();
  try {
    assert.equal(deriveRun({ projects: f.projects, project: 'p1', dir: f.dir, transcripts: path.join(f.base, 'none') }).phase_cost, null);
    fs.writeFileSync(path.join(f.dir, 'state.yaml'), fs.readFileSync(path.join(f.dir, 'state.yaml'), 'utf8').replace('feature-development', 'pr-review'));
    assert.equal(derive(f).phase_cost, null);
  } finally { fs.rmSync(f.base, { recursive: true, force: true }); }
});

test('M2: refusals counts the refusals.jsonl lines by gate and by check; a bad line is skipped; none means zero', T, () => {
  const f = fixture();
  try {
    assert.deepEqual(derive(f).refusals, { total: 3, by_gate: { 'G3.4': 2, answer: 1 }, by_check: { proof: 2, 'answer-verbatim': 1 }, by: { 'G3.4/proof': 2, 'answer/answer-verbatim': 1 } });
    const g = fixture({ withRefusals: false });
    try { assert.deepEqual(derive(g).refusals, { total: 0, by_gate: {}, by_check: {}, by: {} }); } finally { fs.rmSync(g.base, { recursive: true, force: true }); }
  } finally { fs.rmSync(f.base, { recursive: true, force: true }); }
});

test('plan 085 D13: a warning row of refusals.jsonl (level warning) is no refusal', T, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-refw-'));
  try {
    fs.writeFileSync(path.join(dir, 'refusals.jsonl'), [
      { ts: 't', kind: 'gate', id: 'G3.4', check: 'proof', problem: 'x' },
      { ts: 't', kind: 'step', id: 'S3', check: 'brief', problem: 'y', level: 'warning' },
      { ts: 't', kind: 'gate', id: 'G1', check: 'summary', problem: 'z', level: 'warning' },
    ].map((r) => `${JSON.stringify(r)}\n`).join(''));
    assert.deepEqual(refusalCounts(dir), { total: 1, by_gate: { 'G3.4': 1 }, by_check: { proof: 1 }, by: { 'G3.4/proof': 1 } });
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('M1: owner turns in the run\'s window that no answer line quotes become owner.unprompted {ts, step}, with no text', T, () => {
  const f = fixture();
  try {
    const line = derive(f);
    // 10:00 opens the run (before its first line) and 12:30 is after it; 10:12 is quoted by the answer line; 10:22 is not
    assert.deepEqual(line.owner.unprompted, [{ ts: at(10, 22), step: 'S5' }]);
    assert.ok(!JSON.stringify(line).includes('wrong screen'), 'no owner text is kept');
    assert.equal(deriveRun({ projects: f.projects, project: 'p1', dir: f.dir, transcripts: path.join(f.base, 'none') }).owner.unprompted, null, 'no transcript: unknown');
  } finally { fs.rmSync(f.base, { recursive: true, force: true }); }
});

test('a re-derive with no transcript keeps the transcript-derived values of the existing line; one with the transcript replaces them', T, () => {
  const f = fixture();
  const out = path.join(f.base, 'out');
  const read = () => fs.readFileSync(path.join(out, '2026-11.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  try {
    writeRunLine(out, derive(f));
    const first = read()[0];
    assert.ok(first.phase_cost && first.owner.unprompted.length === 1 && first.tokens && first.minutes);
    // plan 089 (D4): the line names the sessions its transcripts cover and keeps each one's tokens, summing to the line's
    assert.equal(first.transcript_ids.length, first.transcripts);
    assert.deepEqual(Object.keys(first.session_tokens), first.transcript_ids);
    assert.equal(Object.values(first.session_tokens).reduce((n, s) => n + s.main + s.agents, 0), first.tokens.total);
    const gone = deriveRun({ projects: f.projects, project: 'p1', dir: f.dir, transcripts: path.join(f.base, 'none') });
    assert.equal(gone.phase_cost, null);
    writeRunLine(out, gone);
    const rows = read();
    assert.equal(rows.length, 1);
    for (const k of ['phase_cost', 'tokens', 'models', 'minutes', 'minutes_agents', 'agents', 'calls', 'records_share', 'product_share', 'transcripts']) assert.deepEqual(rows[0][k], first[k], k);
    assert.deepEqual(rows[0].owner.unprompted, first.owner.unprompted);
    assert.equal(rows[0].owner.turns, first.owner.turns);
    assert.equal(rows[0].refusals.total, 3, 'what the run folder still holds is re-derived');
    // a derive that has the transcript replaces the values
    fs.appendFileSync(path.join(f.transcripts, 'c--repo', 's-1.jsonl'), `${JSON.stringify({ type: 'assistant', timestamp: at(10, 21), message: { id: 'm9', model: 'claude-sonnet-5-5', usage: { input_tokens: 7, output_tokens: 7, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }, content: [{ type: 'text', text: 'x' }] } })}\n`);
    writeRunLine(out, derive(f));
    assert.equal(read()[0].phase_cost.phases['build-review'].calls, first.phase_cost.phases['build-review'].calls + 1);
    // no earlier line and no transcript: unknown stays null
    const out2 = path.join(f.base, 'out2');
    writeRunLine(out2, gone);
    assert.equal(JSON.parse(fs.readFileSync(path.join(out2, '2026-11.jsonl'), 'utf8')).phase_cost, null);
  } finally { fs.rmSync(f.base, { recursive: true, force: true }); }
});

test('writeRunLine: a re-derive that found fewer transcripts than the line it replaces keeps the earlier values and says partial; a full one drops the mark', T, () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'wrl-'));
  const rows = () => fs.readFileSync(path.join(out, '2026-11.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const line = (n, tokens, extra = {}) => ({ run: 'p1/tickets/A-1/runs/r1', started: '2026-11-02T10:00:00Z', transcripts: n, tokens: n ? { main: tokens, agents: 0, total: tokens } : null, phase_cost: n ? { phases: { plan: { calls: tokens } } } : null, owner: { turns: n ? n : null, unprompted: n ? [] : null, answers: 1 }, refusals: { total: n }, ...extra });
  try {
    writeRunLine(out, line(2, 2000));
    // one of the two sessions' transcripts expired: only half the tokens can be recomputed
    writeRunLine(out, line(1, 900));
    let [r] = rows();
    assert.equal(r.tokens.total, 2000, 'the earlier, fuller values stay');
    assert.equal(r.transcripts, 2);
    assert.equal(r.phase_cost.phases.plan.calls, 2000);
    assert.equal(r.owner.turns, 2);
    assert.equal(r.refusals.total, 1, 'what the run folder still holds is re-derived');
    assert.equal(r.partial, true);
    // none left: also partial
    writeRunLine(out, line(0, 0));
    [r] = rows();
    assert.equal(r.tokens.total, 2000);
    assert.equal(r.partial, true);
    // every transcript found again: the new values replace them and the mark goes
    writeRunLine(out, line(2, 2500));
    [r] = rows();
    assert.equal(r.tokens.total, 2500);
    assert.equal('partial' in r, false);
    // more transcripts than before: replaced
    writeRunLine(out, line(3, 3000));
    assert.equal(rows()[0].tokens.total, 3000);
    // a first derive with no transcript, and nothing earlier: nothing to keep, not marked partial
    const fresh = fs.mkdtempSync(path.join(os.tmpdir(), 'wrl-'));
    try { writeRunLine(fresh, line(0, 0)); assert.equal('partial' in JSON.parse(fs.readFileSync(path.join(fresh, '2026-11.jsonl'), 'utf8')), false); } finally { fs.rmSync(fresh, { recursive: true, force: true }); }
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
});

test('writeRunLine (plan 089, D4): a session whose transcript expired while another was added keeps its tokens, adds the new session and names the lost one', T, () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'wrl-'));
  const rows = () => fs.readFileSync(path.join(out, '2026-11.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  // a derive that found these sessions' transcripts, each session with its own tokens
  const line = (per, run = 'r1') => {
    const ids = Object.keys(per); const total = Object.values(per).reduce((n, v) => n + v, 0);
    return { run: `p1/tickets/A-1/runs/${run}`, started: '2026-11-02T10:00:00Z', transcripts: ids.length, transcript_ids: ids, session_tokens: Object.fromEntries(ids.map((id) => [id, { main: per[id], agents: 0 }])), tokens: ids.length ? { main: total, agents: 0, total } : null, phase_cost: ids.length ? { phases: { plan: { calls: total } } } : null, owner: { turns: ids.length, unprompted: [], answers: 1 }, refusals: { total: 1 } };
  };
  try {
    writeRunLine(out, line({ A: 1000 }));
    // A's transcript expired and C was added: the same count, so a count check sees nothing
    writeRunLine(out, line({ C: 400 }));
    let [r] = rows();
    assert.equal(r.tokens.total, 1400, 'A\'s tokens and C\'s');
    assert.equal(r.partial, true);
    assert.deepEqual(r.lost_sessions, ['A']);
    assert.deepEqual(r.transcript_ids, ['C']);
    assert.equal(r.session_tokens.A.main, 1000);
    // the same sessions again, C grown: A is still carried and is not added twice
    writeRunLine(out, line({ C: 450 }));
    [r] = rows();
    assert.equal(r.tokens.total, 1450);
    assert.deepEqual(r.lost_sessions, ['A']);
    // A's transcript found again: the full derive replaces the line and the mark goes
    writeRunLine(out, line({ A: 1000, C: 450 }));
    [r] = rows();
    assert.equal(r.tokens.total, 1450);
    assert.equal('partial' in r, false);
    assert.equal('lost_sessions' in r, false);
    // nothing new and one session lost: the earlier, fuller values stay, and the lost one is named
    writeRunLine(out, line({ A: 1000, B: 500 }, 'r2'));
    writeRunLine(out, line({ B: 480 }, 'r2'));
    r = rows().find((x) => x.run.endsWith('/r2'));
    assert.equal(r.tokens.total, 1500, 'the earlier values stay');
    assert.equal(r.partial, true);
    assert.deepEqual(r.lost_sessions, ['A']);
    assert.deepEqual(r.transcript_ids, ['A', 'B']);
    // a line written before the fields existed: the count rule keeps holding, however many derives follow (review finding)
    const old = { run: 'p1/tickets/A-1/runs/r3', started: '2026-11-02T10:00:00Z', transcripts: 2, tokens: { main: 1500, agents: 0, total: 1500 }, phase_cost: { phases: { plan: { calls: 1500 } } }, owner: { turns: 2, unprompted: [], answers: 1 }, refusals: { total: 1 } };
    writeRunLine(out, old);
    writeRunLine(out, line({ B: 480 }, 'r3'));
    writeRunLine(out, line({ B: 490 }, 'r3'));
    r = rows().find((x) => x.run.endsWith('/r3'));
    assert.equal(r.tokens.total, 1500, 'the old line\'s fuller total survives a second derive');
    assert.equal(r.partial, true);
    assert.equal('transcript_ids' in r, false, 'the kept line does not claim a session list it never had');
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
});

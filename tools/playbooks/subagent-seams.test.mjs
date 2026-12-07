// Plan 073 slice 2b (seams): the call ceiling fires at 60 by count, the hand-over cap is gone, a later agent reads the
// kit card instead of relearning the kit, and the reproducer gets only the work step 8 has not already done.
// Offline, read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 10000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const read = (...p) => fs.readFileSync(path.join(CORE, ...p), 'utf8');
const pb = (...p) => read('playbooks', ...p);
const section = (text, head) => { const i = text.indexOf(head); assert.ok(i >= 0, `missing ${head}`); const j = text.indexOf('\n- **', i + head.length); return text.slice(i, j < 0 ? undefined : j); };
const mdFiles = (dir) => fs.readdirSync(path.join(CORE, dir), { recursive: true }).filter((f) => f.endsWith('.md')).map((f) => path.join(dir, f));

// limits.md §1: reports came at 62 to 110 calls, and 58 agents passed 60 without one, while "about 60" was read loosely.
test('the ceiling fires at 60 calls by count, closing from 50, before the turn limit', T, () => {
  const c = section(pb('_shared', 'run-contract.md'), "**A subagent's ceiling**");
  assert.match(c, /counts its tool calls/);
  assert.match(c, /From call 50 it starts no new step/);
  assert.match(c, /by call 60 it has written/i);
  assert.doesNotMatch(c, /Past about 60 calls/);
  for (const a of ['eos-executor.md', 'eos-investigator.md', 'eos-reviewer.md']) {
    const t = read('agents', a);
    assert.match(t, /Count your tool calls/, a);
    assert.match(t, /[Bb]y call 60/, a);
    assert.doesNotMatch(t, /Past about 60 calls/, a);
    const turns = Number(/^maxTurns: (\d+)$/m.exec(t)?.[1]);
    assert.ok(turns - 60 >= 15, `${a}: maxTurns ${turns} leaves room for the state file and report after call 60`);
  }
});

test('every brief states the ceiling as a count of 60, never "about 60"', T, () => {
  const briefs = [...mdFiles('playbooks'), ...mdFiles('agents')].filter((f) => /about 60 calls/.test(read(f)));
  assert.deepEqual(briefs, [], 'no playbook or agent text keeps "about 60 calls"');
  for (const f of ['bug-resolution/assets/investigate-brief.md', 'bug-resolution/assets/diagnose-brief.md', 'bug-resolution/assets/fix-brief.md',
    'feature-development/assets/build-brief.md', 'feature-development/assets/map-brief.md', 'feature-development/assets/plan-draft-brief.md',
    'pr-review/assets/reader-brief.md', 'ticket-tester/assets/fix-brief.md', 'ticket-tester/assets/fix-b-brief.md',
    'ticket-tester/assets/plan-brief.md', 'ticket-tester/assets/prove-brief.md', '_shared/qa-brief.md', '_shared/qa.md']) {
    assert.match(pb(...f.split('/')), /60 calls by your count/, f);
  }
});

// limits.md §3: the cap fired 0 times in 30 chains; the attempts ceiling and R-DEL-02 bound the runaway case.
test('no text keeps the cap of 2 hand-overs', T, () => {
  const cap = /at most (2|two) hand-overs|two hand-overs|hand-overs at the call ceiling|hand-overs for one piece of work/i;
  const hits = ['playbooks', 'rules', 'agents', 'docs'].flatMap(mdFiles).filter((f) => cap.test(read(f)));
  assert.deepEqual(hits, []);
  assert.doesNotMatch(section(pb('_shared', 'run-contract.md'), "**A subagent's ceiling**"), /stop and ask/i);
});

// Plan 073 Structure principle 3: the diagnosis and the engineer relearned the kit, about 68 calls per run.
test('the first agent that runs a spec writes the kit card, and a later agent of the run reads it instead of the kit docs', T, () => {
  const k = pb('_shared', 'ac-verify.md');
  assert.match(k, /\*\*Kit card\*\*/);
  assert.match(k, /`work\/kit-card\.md`, at most 15 lines/);
  for (const f of ['the spec run command', 'the login file', 'the fixtures', 'the spec folder', 'the base URL', 'the traps met']) assert.ok(k.includes(f), f);
  assert.match(k, /instead of the kit's docs/);
  assert.match(pb('bug-resolution', 'assets', 'investigate-brief.md'), /`work\/kit-card\.md`/);
  assert.match(pb('ticket-tester', 'assets', 'prove-brief.md'), /`work\/kit-card\.md`/);
  for (const f of ['bug-resolution/assets/diagnose-brief.md', 'bug-resolution/assets/fix-brief.md', 'ticket-tester/assets/fix-brief.md', 'ticket-tester/assets/fix-b-brief.md', '_shared/qa-brief.md']) {
    const b = pb(...f.split('/'));
    assert.match(b, /`work\/kit-card\.md`/, f);
    assert.match(b, /instead of the kit's docs/, f);
  }
});

// Plan 072 slice 4: probes, identity and test data took about 36 calls over 27 reproduction items, yet step 8 owns them.
test('the reproducer starts from the probe and the test data step 8 settled, and never redoes them', T, () => {
  const b = pb('bug-resolution', 'assets', 'investigate-brief.md');
  assert.match(b, /the readiness probe and the test data step 8 ran and recorded in `evidence\/E-S8-preflight\.md`/);
  assert.match(b, /never rerun the probe or create the data again/);
  assert.match(b, /A successor/);
  const p1 = pb('bug-resolution', 'references', 'phases', 'p1-reproduce.md');
  assert.match(p1, /only after G-PRE passes/);
  assert.match(p1, /never hands the probe, the identity or the test data to the reproducer/);
});

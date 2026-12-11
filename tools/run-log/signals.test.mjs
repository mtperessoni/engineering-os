// Tests for tools/run-log/signals.mjs (plan 079 slice 4). Offline: small synthetic transcripts, no client data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { specReruns, probeSpecs, stackLoginWork, firstReads, earlyUnitRuns, testsPhaseReviews, unlandedFacts, kitFacts, testsSignals, formatSignals, agentsFromStream, batchesOf } from './signals.mjs';
import { digestLines } from './log.mjs';

const T = { timeout: 10000 };
let n = 0;
const at = (min) => new Date(Date.UTC(2026, 11, 10, 9, min)).toISOString();
const use = (min, name, input) => ({ type: 'assistant', timestamp: at(min), message: { content: [{ type: 'tool_use', id: `t${++n}`, name, input }] } });
const bash = (min, command) => use(min, 'Bash', { command });
const agent = (id, label, ...records) => ({ id, label, records });
const E2E = (spec) => `powershell -File scripts/run.ps1 specs/tickets/X-1/${spec}`;

test('specReruns: a spec rerun with no change in between counts, an edit in between does not', T, () => {
  const a = agent('main', 'main',
    bash(1, E2E('list.spec.ts')),
    bash(2, E2E('list.spec.ts')),
    use(3, 'Edit', { file_path: 'C:/repo/src/List.tsx' }),
    bash(4, E2E('list.spec.ts')),
    use(5, 'Edit', { file_path: 'C:/repo/specs/tickets/X-1/drawer.spec.ts' }),
    bash(6, E2E('drawer.spec.ts')),
    bash(7, E2E('drawer.spec.ts')));
  const r = specReruns([a]);
  // list: run 1, run 2 (rerun at the same state), run 4 after an edit (new state). drawer: run 6 after its own edit, run 7 repeats it.
  const list = r.specs.find((s) => s.spec === 'list.spec.ts');
  assert.equal(list.runs, 3);
  assert.equal(list.reruns, 1);
  assert.equal(r.specs.find((s) => s.spec === 'drawer.spec.ts').reruns, 1);
  assert.equal(r.total, 2);
  assert.match(list.at, /^main#2$/);
});

test('specReruns: only a run of the final batch (verify checks --final) is never a rerun', T, () => {
  const lists = { 'work/e2e.txt': 'specs/tickets/X-1/a.spec.ts\nspecs/tickets/X-1/b.spec.ts\n' };
  const readFile = (p) => lists[p] ?? null;
  const a = agent('main', 'main',
    bash(1, 'node verify.mjs checks run --e2e work/e2e.txt'),
    bash(2, 'node verify.mjs checks run --e2e work/e2e.txt --only-failed'),
    bash(3, 'node verify.mjs checks run --e2e work/e2e.txt --final'));
  const r = specReruns([a], { readFile });
  assert.deepEqual(r.specs.map((s) => [s.spec, s.runs, s.reruns]).sort(), [['a.spec.ts', 3, 1], ['b.spec.ts', 3, 1]]);
  assert.equal(specReruns([agent('m', 'm', bash(1, E2E('b.spec.ts')))]).total, 0);
  assert.equal(specReruns([a], { readFile: () => null }).total, 0); // a list that cannot be read names no spec
});

test('specReruns: a batch whose list file is gone takes its specs from the run\'s proof-batches record', T, () => {
  const batches = batchesOf([`{"ts":"${at(1)}","specs":["specs/x/a.spec.ts"]}`, 'not json', `{"ts":"${at(3)}","spec":"specs/x/a.spec.ts"}`].join('\n'));
  const a = agent('m', 'm', bash(0, 'node verify.mjs checks run --e2e gone.txt'), bash(2, 'node verify.mjs checks run --specs gone.txt'));
  assert.equal(specReruns([a], { batches }).total, 1);
  assert.equal(specReruns([a], {}).total, 0);
});

const rec = (min, o) => JSON.stringify({ id: `b${min}`, repo: 'r', kind: 'plain', head: 'h', ts: at(min), ...o });

test('verify batches are found through a quoted or backslash script path, and a plain checks is no batch', T, () => {
  const forms = ['node "$EOS_CORE/tools/run-state/verify.mjs" checks run --final', "node '$EOS_CORE/tools/run-state/verify.mjs' checks run --e2e l.txt", 'node C:\\core\\tools\\run-state\\verify.mjs checks run --only-failed', 'node "C:\\core\\tools\\run-state\\verify.mjs" checks run --specs l.txt'];
  for (const f of forms) assert.equal(earlyUnitRuns([agent('m', 'm', bash(1, 'npx jest a.test.ts'), bash(2, f))]).first_e2e, 'm#2', f);
  assert.equal(earlyUnitRuns([agent('m', 'm', bash(1, 'node "$EOS_CORE/tools/run-state/verify.mjs" checks run --repo r --mode change'))]).first_e2e, null);
  assert.equal(earlyUnitRuns([agent('m', 'm', bash(1, 'node verify.mjs checks run --e2e-cmd "npx x"'))]).first_e2e, null);
});

test('proof batch records are paired with the call that wrote them, by time, not by order', T, () => {
  const lists = { 'work/e2e.txt': 'specs/x/a.spec.ts\n' };
  const a = agent('m', 'm',
    bash(1, 'node verify.mjs checks run --repo r'), // plain: writes no batch record
    bash(2, 'node verify.mjs checks run --e2e work/e2e.txt'), // readable list, its record at 3
    bash(4, 'node verify.mjs checks run --e2e gone.txt'), // list gone, record at 5
    bash(6, 'node verify.mjs checks run --e2e gone.txt --only-failed'), // record at 7
    bash(8, 'node verify.mjs checks run --final')); // final record at 9
  const batches = batchesOf([rec(3, { specs: { 'specs/x/a.spec.ts': {} } }), rec(5, { specs: { 'specs/x/b.spec.ts': {} } }), rec(7, { specs: { 'specs/x/b.spec.ts': {} } }), rec(9, { kind: 'final', specs: { 'specs/x/a.spec.ts': {}, 'specs/x/b.spec.ts': {} } })].join('\n'));
  const r = specReruns([a], { batches, readFile: (p) => lists[p] ?? null });
  // a: runs at 2 and 9 (final, never a rerun); b: runs at 4, 6 and 9 (final) -> the run at 6 repeats the one at 4.
  assert.deepEqual(r.specs.map((s) => [s.spec, s.runs, s.reruns]).sort(), [['a.spec.ts', 2, 0], ['b.spec.ts', 3, 1]]);
});

test('two repositories: back-to-back batch calls take the record of their own --repo', T, () => {
  const a = agent('m', 'm',
    bash(1, 'node verify.mjs checks run --repo fe --e2e gone.txt'),
    bash(2, 'node verify.mjs checks run --repo bff --e2e gone.txt'), // started before fe's record is written
    bash(6, 'node verify.mjs checks run --repo fe --e2e gone.txt'),
    bash(7, 'node verify.mjs checks run --repo bff --e2e gone.txt'));
  const batches = batchesOf([
    rec(3, { id: 'fe1', repo: 'fe', specs: { 'specs/x/f.spec.ts': {} } }), rec(4, { id: 'bff1', repo: 'bff', specs: { 'specs/x/b.spec.ts': {} } }),
    rec(8, { id: 'fe2', repo: 'fe', specs: { 'specs/x/f.spec.ts': {} } }), rec(9, { id: 'bff2', repo: 'bff', specs: { 'specs/x/b.spec.ts': {} } })].join('\n'));
  const r = specReruns([a], { batches });
  assert.deepEqual(r.specs.map((s) => [s.spec, s.runs, s.reruns]).sort(), [['b.spec.ts', 2, 1], ['f.spec.ts', 2, 1]]);
  // a call without --repo takes a record when the run has one repo only
  const one = agent('m', 'm', bash(1, 'node verify.mjs checks run --e2e gone.txt'));
  assert.equal(specReruns([one], { batches: batchesOf(rec(2, { repo: 'fe', specs: { 'specs/x/f.spec.ts': {} } })) }).specs.length, 1);
  assert.equal(specReruns([one], { batches }).specs.length, 0); // two repos: a call naming none matches no record
});

test('proof batch records win over the call\'s list file; a repeated id (the suite completing a final batch) is one record', T, () => {
  const batches = batchesOf([rec(2, { id: 'f', kind: 'final', specs: { 'specs/x/a.spec.ts': {} }, suite: { status: 'pending' } }), rec(3, { id: 'f', kind: 'final', specs: { 'specs/x/a.spec.ts': {} }, suite: { status: 'pass' } })].join('\n'));
  assert.equal(batches.length, 1);
  const a = agent('m', 'm', bash(1, 'node verify.mjs checks run --e2e l.txt'), bash(4, 'node verify.mjs checks run --e2e l.txt'));
  const readFile = () => 'specs/x/other.spec.ts\n';
  const r = specReruns([a], { batches, readFile });
  assert.deepEqual(r.specs.map((s) => s.spec).sort(), ['a.spec.ts', 'other.spec.ts']);
});

test('batchesOf: reads the record verify.mjs writes, whose specs are keyed by path', T, () => {
  const line = JSON.stringify({ id: 'r-batch-1', repo: 'r', kind: 'plain', head: 'h', ts: 't1', cmd: 'Spec rows', specs: { 'specs/x/a.spec.ts': { status: 'fail' }, 'specs/x/b.spec.ts': { status: 'pass' } }, flaky: [] });
  assert.deepEqual(batchesOf(line), [{ id: 'r-batch-1', repo: 'r', kind: 'plain', ts: 't1', specs: ['a.spec.ts', 'b.spec.ts'] }]);
});

test('specReruns: a loop variable or template is not a spec name', T, () => {
  const a = agent('m', 'm', bash(1, 'foreach ($f in $list) { .\\scripts\\run.ps1 specs/$f.spec.ts }'), bash(2, 'foreach ($f in $list) { .\\scripts\\run.ps1 specs/$f.spec.ts }'), bash(3, 'Set-Content specs/${name}.spec.ts "x"'));
  assert.equal(specReruns([a]).specs.length, 0);
  assert.equal(probeSpecs([agent('m', 'm', bash(1, 'echo x > specs/$probe.spec.ts'))]).specs.length, 0);
});

test('specReruns: spec edits written by a shell redirect or PowerShell cmdlet bump that spec only', T, () => {
  const a = agent('m', 'm', bash(1, E2E('a.spec.ts')), bash(2, "cat > specs/a.spec.ts <<'EOF'\nx\nEOF"), bash(3, E2E('a.spec.ts')), bash(4, E2E('a.spec.ts')));
  assert.equal(specReruns([a]).specs[0].reruns, 1);
  const b = agent('m', 'm', bash(1, E2E('a.spec.ts')), bash(2, '"x" | Set-Content -Path specs/a.spec.ts'), bash(3, E2E('a.spec.ts')), bash(4, 'Out-File specs/a.spec.ts -InputObject x'), bash(5, E2E('a.spec.ts')));
  assert.equal(specReruns([b]).total, 0);
});

test('specReruns: writing a code file by redirect or cmdlet changes the shared state', T, () => {
  const a = agent('m', 'm', bash(1, E2E('a.spec.ts')), bash(2, 'echo x > src/List.tsx'), bash(3, E2E('a.spec.ts')), bash(4, 'Add-Content src/api.ts "y"'), bash(5, E2E('a.spec.ts')));
  assert.equal(specReruns([a]).total, 0);
});

test('probeSpecs: throwaway specs written or run are listed with their run count and writer', T, () => {
  const qa = agent('qa1', 'QA one',
    use(1, 'Write', { file_path: 'C:/kit/specs/tickets/X-1/data-probe.spec.ts' }),
    bash(2, E2E('data-probe.spec.ts')), bash(3, E2E('data-probe.spec.ts')),
    use(4, 'Write', { file_path: 'C:/kit/specs/tickets/X-1/real.spec.ts' }), bash(5, E2E('real.spec.ts')));
  const r = probeSpecs([qa]);
  assert.equal(r.specs.length, 1);
  assert.deepEqual({ spec: r.specs[0].spec, runs: r.specs[0].runs, by: r.specs[0].by }, { spec: 'data-probe.spec.ts', runs: 2, by: 'QA one' });
  assert.equal(probeSpecs([agent('m', 'm', bash(1, E2E('real.spec.ts')))]).specs.length, 0);
});

test('stackLoginWork: stack or login work by an agent after the first is rediscovery', T, () => {
  const one = agent('a1', 'QA one', bash(1, 'Start-Process node -ArgumentList dist/main.js'), bash(2, E2E('a.spec.ts')), bash(3, "node -e \"page.context().setStorageState('auth/qa.json')\""));
  const two = agent('a2', 'QA two', bash(10, 'cmd /c nx run web:start > out.txt'), bash(11, E2E('a.spec.ts')));
  const three = agent('a3', 'QA three', bash(20, E2E('a.spec.ts')), bash(21, 'node stack.mjs status'));
  const r = stackLoginWork([one, two, three]);
  assert.equal(r.first, 'QA one');
  assert.deepEqual(r.others.map((o) => o.agent), ['QA two']);
  assert.equal(r.agents.find((o) => o.agent === 'QA one').stack, 1);
  assert.equal(r.agents.find((o) => o.agent === 'QA one').login, 1);
  assert.equal(r.rediscovered, true);
  assert.equal(stackLoginWork([one, three]).rediscovered, false);
});

test('a command that only reads names a runner or a server without running it', T, () => {
  const a = agent('a', 'QA', bash(1, 'grep -n "docker compose up" docs/env.md | head'), bash(2, 'cat scripts/run.ps1 specs/a.spec.ts'), bash(3, E2E('a.spec.ts')), bash(4, 'R=/x; git -C repo status --porcelain | head'));
  assert.equal(stackLoginWork([a]).agents.length, 0);
  assert.equal(specReruns([a]).specs[0].runs, 1);
  assert.equal(earlyUnitRuns([a]).first_e2e, 'QA#3');
});

test('stackLoginWork: an agent that is not testing is not counted (a builder starting a generator)', T, () => {
  const builder = agent('b', 'Builder', bash(1, 'Start-Process node generate.mjs'));
  const qa = agent('q', 'QA', bash(2, 'Start-Process node dist/main.js'), bash(3, E2E('a.spec.ts')));
  const r = stackLoginWork([builder, qa]);
  assert.equal(r.first, 'QA');
  assert.equal(r.rediscovered, false);
});

test('firstReads: a tests agent whose first calls are not an area brief is flagged', T, () => {
  const good = agent('g', 'QA good', bash(1, 'npm run brief -- --from-diff main'), bash(2, E2E('a.spec.ts')));
  const late = agent('l', 'QA late', use(1, 'Read', { file_path: 'C:/repo/src/a.ts' }), bash(2, 'ls'), bash(3, 'cat x'), bash(4, 'npm run brief -- jobs'), bash(5, E2E('a.spec.ts')));
  const never = agent('n', 'QA never', bash(1, 'ls'), bash(2, E2E('a.spec.ts')));
  const reads = agent('r', 'QA area file', use(1, 'Read', { file_path: 'C:/kit/areas/jobs.md' }), bash(2, E2E('a.spec.ts')));
  const notTests = agent('x', 'Builder', use(1, 'Read', { file_path: 'C:/repo/src/a.ts' }), use(2, 'Edit', { file_path: 'C:/repo/src/a.ts' }));
  const r = firstReads([good, late, never, reads, notTests]);
  assert.deepEqual(r.agents.map((a) => [a.agent, a.brief_at]), [['QA good', 1], ['QA late', 4], ['QA never', null], ['QA area file', 1]]);
  assert.deepEqual(r.flagged.sort(), ['QA late', 'QA never']);
});

test('earlyUnitRuns: unit runs before the first e2e batch, whole-suite and repeated ones counted', T, () => {
  const a = agent('m', 'm',
    bash(1, 'npx jest src/List.test.tsx'),
    bash(2, 'npx jest src/List.test.tsx'),
    bash(3, 'npx jest'),
    use(4, 'Edit', { file_path: 'C:/repo/src/List.tsx' }),
    bash(5, 'npx jest src/List.test.tsx'),
    bash(6, E2E('a.spec.ts')),
    bash(7, 'npx jest'));
  const r = earlyUnitRuns([a]);
  assert.deepEqual({ runs: r.runs, whole_suite: r.whole_suite, repeats: r.repeats }, { runs: 4, whole_suite: 1, repeats: 1 });
  assert.equal(r.first_e2e, 'm#6');
  assert.equal(earlyUnitRuns([agent('m', 'm', bash(1, 'npx jest a.test.ts'))]).first_e2e, null);
});

test('testsPhaseReviews: reviews dispatched after the first e2e batch, and ledger rounds after it', T, () => {
  const a = agent('m', 'm',
    use(1, 'Agent', { subagent_type: 'eos-reviewer', description: 'review the diff' }),
    bash(2, E2E('a.spec.ts')),
    use(3, 'Agent', { subagent_type: 'eos-reviewer', description: 'review the fix diff' }),
    use(4, 'Agent', { subagent_type: 'eos-executor', description: 'fix' }));
  const r = testsPhaseReviews([a]);
  assert.deepEqual({ total: r.total, after_first_e2e: r.after_first_e2e }, { total: 2, after_first_e2e: 1 });
  const l = testsPhaseReviews([a], [{ kind: 'review', round: 1, ts: at(1) }, { kind: 'review', round: 2, ts: at(3) }, { kind: 'review', round: 3, ts: at(30) }]);
  assert.deepEqual({ ledger_total: l.ledger_total, ledger_after: l.ledger_after_first_e2e }, { ledger_total: 3, ledger_after: 2 });
});

test('kitFacts and unlandedFacts: a run-record fact with no proven line in the kit is unlanded', T, () => {
  const kit = ['# Area jobs', '- BFF needs REDIS_HOST as process env before start', '  proved: 2026-12-10 run-1 by stack.mjs', '- Plain note without proof about housekeeping drawers', '- Login qa user with storage file localhost_3000', '  observed: 2026-12-10 run-1'].join('\n');
  assert.deepEqual(kitFacts(kit).length, 2); // the bullet with no proof line is not a kit fact
  const card = ['# Kit card', '- Traps: the BFF needs REDIS_HOST as process env or it will not start.', '- Locators: the timeline select uses ant-select-selection-item with data-testid inspection-origin-icon.', '- ok'].join('\n');
  const r = unlandedFacts([{ file: 'work/kit-card.md', text: card }], kitFacts(kit));
  assert.equal(r.facts, 2);
  assert.equal(r.landed, 1);
  assert.equal(r.unlanded.length, 1);
  assert.match(r.unlanded[0].fact, /ant-select-selection-item/);
  assert.equal(unlandedFacts([{ file: 'work/kit-card.md', text: card }], []).unlanded.length, 2);
});

test('testsSignals and formatSignals: one report over the agents, silent when no tests ran', T, () => {
  const one = agent('a1', 'QA one', bash(1, 'Start-Process node dist/main.js'), use(2, 'Write', { file_path: 'x/probe-rooms.spec.ts' }), bash(3, E2E('probe-rooms.spec.ts')), bash(4, E2E('probe-rooms.spec.ts')));
  const two = agent('a2', 'QA two', bash(10, 'docker compose up -d'), bash(11, E2E('probe-rooms.spec.ts')));
  const s = testsSignals({ agents: [one, two] });
  assert.equal(s.spec_reruns.total, 2);
  assert.equal(s.probe_specs.specs[0].spec, 'probe-rooms.spec.ts');
  assert.equal(s.stack_login.rediscovered, true);
  assert.deepEqual(s.first_reads.flagged.sort(), ['QA one', 'QA two']);
  const text = formatSignals(s).join('\n');
  for (const k of ['spec reruns', 'probe specs', 'stack/login', 'first reads', 'unit runs before', 'review rounds']) assert.ok(text.includes(k), k);
  assert.equal(testsSignals({ agents: [agent('m', 'm', bash(1, 'ls'))] }), null);
});

test('agentsFromStream: subagent messages are grouped under the Agent call that launched them', T, () => {
  const launch = { type: 'assistant', message: { content: [{ type: 'tool_use', id: 'L1', name: 'Agent', input: { description: 'QA run' } }] } };
  const sub = { ...bash(1, E2E('a.spec.ts')), parent_tool_use_id: 'L1' };
  const user = { type: 'user', parent_tool_use_id: 'L1', message: { content: [] } };
  const agents = agentsFromStream([JSON.stringify(launch), JSON.stringify(sub), JSON.stringify(user), '', bash(2, 'ls')]);
  assert.deepEqual(agents.map((a) => [a.label, a.records.length]), [['main', 2], ['QA run', 1]]);
});

test('digestLines: a session with e2e runs carries tests_signals, one with none does not', T, () => {
  const lines = (...r) => r.map((x) => JSON.stringify({ sessionId: 's1', cwd: 'C:/work/app', ...x }));
  const withTests = digestLines(lines(bash(1, E2E('a.spec.ts')), bash(2, E2E('a.spec.ts')), bash(3, E2E('a.spec.ts'))));
  assert.equal(withTests.tests_signals.spec_reruns, 2);
  assert.equal(digestLines(lines(bash(1, 'ls'))).tests_signals, undefined);
  const sub = [{ meta: { description: 'QA agent', agentType: 'eos-executor', toolUseId: 'u1' }, lines: lines(bash(1, E2E('b.spec.ts')), bash(2, E2E('b.spec.ts')), bash(3, E2E('b.spec.ts'))) }];
  const d = digestLines(lines(bash(1, 'ls')), { subagents: sub });
  assert.equal(d.tests_signals.spec_reruns, 2);
  assert.deepEqual(d.tests_signals.first_reads_flagged, ['QA agent']);
});

test('digestLines: unit runs alone do not add tests_signals, only e2e runs do', T, () => {
  const lines = (...r) => r.map((x) => JSON.stringify({ sessionId: 's1', cwd: 'C:/work/app', ...x }));
  assert.equal(digestLines(lines(bash(1, 'npx jest a.test.ts'), use(2, 'Write', { file_path: 'x/probe.spec.ts' }))).tests_signals, undefined);
  assert.ok(digestLines(lines(bash(1, 'node verify.mjs checks run --final'))).tests_signals);
});

test('stackLoginWork: the main thread may start the stack first, a QA agent doing it again is rediscovery', T, () => {
  const main = agent('main', 'main', bash(1, 'Start-Process node dist/main.js'), bash(2, E2E('a.spec.ts')));
  const qa = agent('q', 'QA', bash(5, 'node scripts/stack.mjs up'), bash(6, E2E('a.spec.ts')));
  const r = stackLoginWork([qa, main]);
  assert.equal(r.first, 'main');
  assert.deepEqual(r.others.map((o) => o.agent), ['QA']);
  const notTester = agent('main', 'main', bash(1, 'Start-Process node dist/main.js'));
  assert.equal(stackLoginWork([notTester, qa]).first, 'main'); // the main thread counts even when it runs no spec
});

test('stackLoginWork: checking a port is counted apart and is not stack work', T, () => {
  const one = agent('a', 'QA one', bash(1, 'Start-Process node dist/main.js'), bash(2, 'Get-NetTCPConnection -LocalPort 4000'), bash(3, E2E('a.spec.ts')));
  const two = agent('b', 'QA two', bash(10, 'Get-NetTCPConnection -LocalPort 4000'), bash(11, 'netstat -ano'), bash(12, 'npx wait-on http://localhost:3000'), bash(13, E2E('a.spec.ts')));
  const r = stackLoginWork([one, two]);
  assert.equal(r.rediscovered, false);
  assert.equal(r.agents.length, 1);
  assert.equal(r.agents[0].ports, 1);
});

test('firstReads: the contract files, ToolSearch and TodoWrite are not early reads; the main thread is never flagged', T, () => {
  const ok = agent('o', 'QA ok', use(1, 'ToolSearch', { query: 'x' }), use(2, 'TodoWrite', { todos: [] }), use(3, 'Read', { file_path: 'C:/core/playbooks/_shared/qa.md' }), use(4, 'Read', { file_path: 'C:/vault/knowledge/INDEX.md' }), bash(5, 'ls'), bash(6, 'npm run brief -- --from-diff main'), bash(7, E2E('a.spec.ts')));
  const late = agent('l', 'QA late', use(1, 'mcp__playwright__browser_navigate', { url: 'x' }), bash(2, 'npm run brief -- jobs'), bash(3, E2E('a.spec.ts')));
  const main = agent('main', 'main', bash(1, E2E('a.spec.ts')));
  const r = firstReads([ok, late, main]);
  assert.deepEqual(r.flagged, ['QA late']);
  assert.equal(r.agents.length, 3);
  assert.equal(r.agents.find((a) => a.agent === 'QA ok').brief_at, 6);
});

test('testsSignals and formatSignals: --run without a kit says no kit given instead of every fact unlanded', T, () => {
  const a = agent('m', 'm', bash(1, E2E('a.spec.ts')));
  const files = [{ file: 'work/kit-card.md', text: '- Traps: the BFF needs REDIS_HOST as process env or it will not start.' }];
  const s = testsSignals({ agents: [a], files, kit: null });
  assert.equal(s.unlanded.skipped, 'no kit given');
  assert.match(formatSignals(s).join('\n'), /no kit given/);
  assert.equal(testsSignals({ agents: [a], files, kit: [] }).unlanded.unlanded.length, 1);
});

test('probeSpecs: a probe is matched by name token, not by a substring of another word', T, () => {
  const a = agent('m', 'm', bash(1, E2E('data-explorer.spec.ts')), bash(2, E2E('probe.spec.ts')), bash(3, E2E('data-probe.spec.ts')), bash(4, E2E('explorer-panel.spec.ts')), bash(5, E2E('explore-rooms.spec.ts')));
  assert.deepEqual(probeSpecs([a]).specs.map((s) => s.spec).sort(), ['data-probe.spec.ts', 'explore-rooms.spec.ts', 'probe.spec.ts']);
});

// Plan 082: the final verification's own signals, read from a run's ledger and proof batches (no transcript).
import { verificationSignals, formatVerification, batchRecordsOf } from './signals.mjs';

test('verificationSignals: a full suite started again at one commit, a final batch repeated at one state, infra and flaky specs, cold stack starts', T, () => {
  const proc = (command, event, ts = '2026-12-10T21:00:00Z') => ({ kind: 'process', command, event, ts });
  const ledger = [
    proc('verify.mjs suite fe at 33790fddf67b (full suite)', 'started'), proc('verify.mjs suite fe at 33790fddf67b (full suite)', 'stopped'),
    proc('verify.mjs suite fe at 33790fddf67b, second full run', 'started'), proc('verify.mjs suite fe at 33790fddf67b, second full run', 'stopped'),
    proc('verify.mjs suite --repo fe (card tree b1c03a941ae9)', 'started'),
    proc('nx run app-client:start (card tree 53ed39721bd5, port 3000)', 'started'), proc('nx run app-client:start (card tree 53ed39721bd5, port 3000)', 'stopped'),
    proc('nx run app-client:start (card tree 7abc98d6bb5d, port 3000)', 'started'), proc('nx run app-client:start (dev server, PORT=3001)', 'started'),
  ];
  const b = (id, tree, specs, extra = {}) => ({ id, repo: 'fe', kind: 'final', head: 'h', tree, fp: 'f', clean: true, specs, flaky: [], suite: { status: 'pending' }, ...extra });
  const batches = [
    b('fe-batch-1', 'T1', { 'a.spec.ts': { status: 'fail', infra: true }, 'b.spec.ts': { status: 'pass' } }),
    b('fe-batch-2', 'T1', { 'a.spec.ts': { status: 'pass' }, 'b.spec.ts': { status: 'pass' } }, { flaky: ['a.spec.ts'] }),
    b('fe-batch-3', 'T2', { 'a.spec.ts': { status: 'pass' } }),
    b('fe-batch-4', 'T2', { 'a.spec.ts': { status: 'pass' } }),
  ];
  const s = verificationSignals({ ledger, batches });
  assert.deepEqual(s.suite_reruns, { runs: 3, reruns: 1, at: ['33790fddf67b'] });
  assert.equal(s.final_batches.total, 4);
  assert.equal(s.final_batches.same_state_repeats, 1, 'fe-batch-4 repeats fe-batch-3 at the same tree');
  assert.equal(s.infra_specs, 1);
  assert.equal(s.flaky_specs, 1);
  assert.equal(s.cold_stack_starts.total, 3);
  assert.equal(s.cold_stack_starts.trees, 2, 'a start with no tree in its line is not counted as a tree');
  const text = formatVerification(s).join('\n');
  assert.match(text, /full suite runs at an unchanged commit: 1 rerun\(s\) in 3 run\(s\)/);
  assert.match(text, /final batches: 4, repeated at an unchanged state: 1/);
  assert.match(text, /specs failed by the command, not the spec \(infra\): 1; flaky: 1/);
});

test('verificationSignals: a run with none of these has no repeats; no data gives null', T, () => {
  assert.equal(verificationSignals({ ledger: [], batches: [] }), null);
  const s = verificationSignals({ ledger: [{ kind: 'process', command: 'verify.mjs suite fe at aaaaaaaaaaaa', event: 'started' }], batches: [] });
  assert.deepEqual(s.suite_reruns, { runs: 1, reruns: 0, at: [] });
  assert.equal(batchRecordsOf('not json\n{"id":"x","repo":"fe","kind":"final"}\n{"id":"x","repo":"fe","kind":"final","specs":{}}\n').length, 1, 'a line repeating an id replaces the earlier one');
});

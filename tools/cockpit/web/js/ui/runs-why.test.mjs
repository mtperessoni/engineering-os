// Why a run failed or stopped (owner, 2026-11-08): read from its report and its finding records. Offline, over the fixture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fixture, iso, ledger, state } from '../../../test/fixture.mjs';
import { buildSnapshot } from '../../../model.mjs';
import { lite, runDetail } from '../../../serve.mjs';
import { S } from '../state.js';
import { route } from '../routes.js';
import { verdictOf } from './runs.js';

const T = { timeout: 20000 };
const f = fixture();
const SUBJECT = 'ABC-50';
const dirOf = (run) => `projects/a/tickets/${SUBJECT}/runs/${run}`;
const report = (outcome, rest = '') => `# Report\n\n## Outcome\n${outcome}\n\n## Facts\n- Matrix: ticket criteria 39/51 confirmed, 1 unmet (AC-6.1). (confirmed, E-G-AC)\n- Other fact. (confirmed, E-1)\n\n${rest}`;
const TAIL = '## Not done\n- 53 matrix rows: re-test with Docker running (Next 1). (confirmed, E-2)\n\n## Time\n1 h\n\n## Next\n1. Re-test at the fix commits.\n2. Close.\n';
const run = (name, status, reportText, extra = {}) => ({
  [`${dirOf(name)}/state.yaml`]: state({ playbook: 'ticket-tester', subject: SUBJECT, status, next: 'END' }),
  [`${dirOf(name)}/ledger.jsonl`]: ledger([{ ts: iso(50), kind: 'evidence', id: 'E-1', claim: 'a claim', status: 'confirmed', artifact: 'state.yaml' }, { ts: iso(40), kind: 'step', step: 'S0.1', result: 'ok' }]),
  ...(reportText ? { [`${dirOf(name)}/report.md`]: reportText } : {}),
  ...extra,
});
const files = {
  ...run('ticket-tester-r1', 'partial', report('partial. Verdict FAIL (partial: P4 layout, not run: environment); exits X-ENV fired. (confirmed, E-3, E-4)', TAIL), {
    [`${dirOf('ticket-tester-r1')}/evidence/F1.md`]: '# F1 (Low): a small thing\n\nRow: AC-1\n',
  }),
  ...run('ticket-tester-r2', 'done', report('done. Verdict FAIL at fe abc; the owner chose a re-test. (confirmed, E-5)', TAIL), {
    [`${dirOf('ticket-tester-r2')}/evidence/F1.md`]: '# F1 (Low): a small thing\n',
    [`${dirOf('ticket-tester-r2')}/evidence/F2.md`]: '# F2 (High): jobs are ordered by start time\n',
    [`${dirOf('ticket-tester-r2')}/evidence/F3.md`]: 'no heading here\n',
  }),
  ...run('ticket-tester-r3', 'done', report('done. Verdict PASS WITH NOTES at fe abc, after one fix round; FAIL before the fix. (confirmed, E-6)', TAIL)),
  ...run('ticket-tester-r4', 'partial', null),
};
for (const [rel, text] of Object.entries(files)) {
  const file = path.join(f.vault, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}
const snap = buildSnapshot(f.opts);
const byName = (list, name) => list.find((r) => r.folder === name);
const fullOf = (name) => byName(snap.runs, name);
const { generated, ...rest } = lite(snap);
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

async function ticket(show = []) {
  Object.assign(S, { snap: { version: 'v1', generated, ...rest, error: null }, version: 'v1', details: false, recent: false, page: {}, show: new Set(show) });
  S.runs.clear(); S.sessions.clear();
  for (const r of snap.runs) { const { dir, ...open } = r; S.runs.set(r.id, open); }
  return String(await route(`#/t/a/${SUBJECT}`));
}
const itemOf = (page, name) => page.split('class="ritem ').slice(1).find((i) => i.includes(name));

test('a partly done run says why, from its report, without its evidence labels', T, () => {
  const w = fullOf('ticket-tester-r1').why;
  assert.equal(w.outcome, 'Verdict FAIL (partial: P4 layout, not run: environment); exits X-ENV fired.');
  assert.equal(w.line, w.outcome, 'stopped: the line is why it stopped');
  assert.equal(w.matrix, 'ticket criteria 39/51 confirmed, 1 unmet (AC-6.1).');
  assert.deepEqual(w.not_done, ['53 matrix rows: re-test with Docker running.']);
  assert.deepEqual(w.next, ['Re-test at the fix commits.'], 'closing is no next step');
});

test('a failed run lists its findings, the worst first, and its line names the worst', T, () => {
  const w = fullOf('ticket-tester-r2').why;
  assert.deepEqual(w.findings.map((x) => [x.id, x.severity, x.title, x.file]), [
    ['F2', 'High', 'jobs are ordered by start time', 'evidence/F2.md'],
    ['F1', 'Low', 'a small thing', 'evidence/F1.md'],
  ], 'a record with no heading in the form is left out');
  assert.equal(w.line, 'F2 (High): jobs are ordered by start time (+1 more)');
});

test('the verdict in the report counts, where the progress line has none', T, () => {
  assert.equal(fullOf('ticket-tester-r1').verdict, 'FAIL');
  assert.equal(fullOf('ticket-tester-r3').verdict, 'PASS WITH NOTES', 'the verdict, not a word later in the sentence');
  assert.equal(verdictOf({ status: 'partial', verdict: 'FAIL', progress: 'left layout, verdict' }).word, 'Fail');
  assert.equal(verdictOf({ status: 'abandoned', verdict: 'FAIL' }), null, 'an abandoned run has none');
});

test('a clean verdict has nothing to explain, and a run with no report says nothing it cannot know', T, () => {
  assert.equal(fullOf('ticket-tester-r3').why, null);
  assert.equal(fullOf('ticket-tester-r4').why, null);
  assert.equal(fullOf('ticket-tester-r4').verdict, null);
});

test('closed, the line says why; open, the run shows the outcome, findings, what is left and the next step', T, async () => {
  const page = await ticket();
  const closed = itemOf(page, 'ticket-tester-r2');
  assert.match(closed, /aria-expanded="false"/);
  assert.match(text(closed), /F2 \(High\): jobs are ordered by start time \(\+1 more\)/);
  assert.match(closed, /pill bad[^>]*>Fail</);
  assert.doesNotMatch(closed, /class="rwhy-box"/, 'the detail only opens with the run');
  const partial = text(itemOf(page, 'ticket-tester-r1'));
  assert.match(partial, /exits X-ENV fired/);
  assert.match(partial, /Fail/, 'a partly done run with a failed verdict shows both');
  assert.doesNotMatch(text(itemOf(page, 'ticket-tester-r3')), /Why it/);

  const id = fullOf('ticket-tester-r2').id;
  const open = itemOf(await ticket([`run-open-${id}`]), 'ticket-tester-r2');
  assert.match(text(open), /Why it failed/);
  assert.match(text(open), /Verdict FAIL at fe abc; the owner chose a re-test\./);
  assert.match(text(open), /ticket criteria 39\/51 confirmed/);
  assert.match(open, /data-file="evidence\/F2\.md"/, 'a finding opens its record');
  assert.match(text(open), /53 matrix rows: re-test with Docker running\./);
  assert.match(text(open), /Re-test at the fix commits\./);
  assert.doesNotMatch(open, /E-5|\(confirmed/, 'no evidence labels in what the operator reads');
});

test('a partly done run with no failed verdict is why it stopped', T, async () => {
  const stopped = { ...fullOf('ticket-tester-r1'), verdict: null };
  const { dir, ...open } = stopped;
  await ticket();
  S.runs.set(stopped.id, open);
  S.snap = { ...S.snap, runs: S.snap.runs.map((r) => (r.id === stopped.id ? { ...r, verdict: null } : r)) };
  S.show = new Set([`run-open-${stopped.id}`]);
  const page = String(await route(`#/t/a/${SUBJECT}`));
  assert.match(text(itemOf(page, 'ticket-tester-r1')), /Why it stopped/);
});

test('the snapshot carries the line and not the detail: evidence, the report and raw events come with the opened run', T, async () => {
  const light = byName(rest.runs, 'ticket-tester-r2');
  assert.ok(!('evidence' in light), 'no evidence in the snapshot');
  assert.equal(light.evidence_count, 1);
  assert.deepEqual(light.why, { line: fullOf('ticket-tester-r2').why.line });
  assert.equal(light.verdict, 'FAIL');
  const id = fullOf('ticket-tester-r2').id;
  const page = itemOf(await ticket([`run-open-${id}`, `evidence-${id}`]), 'ticket-tester-r2');
  assert.match(text(page), /a claim/, 'it still opens');
});

test('an opened run sends its evidence and the whole why, and no raw ledger lines or folder', T, () => {
  const sent = runDetail(fullOf('ticket-tester-r2'));
  assert.ok(!('events' in sent) && !('dir' in sent));
  assert.equal(sent.evidence.length, 1);
  assert.equal(sent.why.findings.length, 2);
  assert.ok(sent.files.includes('evidence/F2.md'));
});

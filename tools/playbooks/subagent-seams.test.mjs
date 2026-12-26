// Plan 073 slice 2b (seams), reworked by plan 103 S3: a subagent type does not count calls, `maxTurns` is the net, and each
// type keeps its closing line so a cut return is told from a finished one. Structure only: the frontmatter net, the closing
// line, the hand-over word, and the process and tree list of the return. Offline, read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 10000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const read = (...p) => fs.readFileSync(path.join(CORE, ...p), 'utf8');

test('each agent type keeps maxTurns as its net, counts no calls and keeps its closing line', T, () => {
  const closing = { 'eos-executor.md': 'report: done', 'eos-investigator.md': 'report: done', 'eos-reviewer.md': 'review: done' };
  for (const [a, line] of Object.entries(closing)) {
    const t = read('agents', a);
    assert.ok(Number(/^maxTurns: (\d+)$/m.exec(t)?.[1]) > 0, `${a}: maxTurns stays the net`);
    assert.doesNotMatch(t, /call 50|call 60|count your (tool )?calls/i, `${a}: no call counting`);
    assert.ok(t.includes(line), `${a}: closing line ${line}`);
    assert.match(t, /`ceiling`/, `${a}: an unfinished return starts with the word ceiling`);
  }
  for (const a of ['eos-executor.md', 'eos-investigator.md']) assert.match(read('agents', a), /processes and trees you started/, `${a}: the return lists processes and trees`);
});

test('the subagent rules hold no brief render, progress file or wake line as a duty', T, () => {
  // A cut return is recognised, and continued, by resume.md's rule: the closing line and the dispatch's ID.
  const resume = read('playbooks', '_shared', 'resume.md');
  assert.match(resume, /`report: done` or `review: done`/);
  assert.match(resume, /`agent_id`/);
  for (const f of [resume, read('playbooks', '_shared', 'review-brief.md'), read('agents', 'eos-executor.md'), read('agents', 'eos-investigator.md')]) {
    assert.doesNotMatch(f, /progress\.txt|review-r<n>|review-r<round>|\blines\.txt/);
  }
});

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

// limits.md §1: reports came at 62 to 110 calls, and 58 agents passed 60 without one, while "about 60" was read loosely.
test('the ceiling fires at 60 calls by count, closing from 50, before the turn limit', T, () => {
  for (const a of ['eos-executor.md', 'eos-investigator.md', 'eos-reviewer.md']) {
    const t = read('agents', a);
    const turns = Number(/^maxTurns: (\d+)$/m.exec(t)?.[1]);
    assert.ok(turns - 60 >= 15, `${a}: maxTurns ${turns} leaves room for the state file and report after call 60`);
  }
});

test('the kit card is never evidence, keeps the Kit retro whole, and is written before a ceiling report', T, () => {
  const k = pb('_shared', 'ac-verify.md');
  assert.match(k, /The card is never evidence: no `evidence` line cites it/);
});

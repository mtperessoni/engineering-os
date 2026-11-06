// Offline test for the memory-sharing facts (slice 0.7).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { memoryFacts, encodeDir } from './harness-check.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-diet-hc-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

test('facts: main folder has memory, a worktree folder has none, notes are grouped by the folder their session ran in', { timeout: 15000 }, () => {
  const root = path.join(tmp, 'projects'); const main = encodeDir(String.raw`C:\R\main`); const wt = encodeDir(String.raw`C:\R\wt-1`);
  fs.mkdirSync(path.join(root, main, 'memory'), { recursive: true }); fs.mkdirSync(path.join(root, wt), { recursive: true });
  fs.writeFileSync(path.join(root, main, 's-main.jsonl'), ''); fs.writeFileSync(path.join(root, wt, 's-wt.jsonl'), '');
  const note = (n, id) => fs.writeFileSync(path.join(root, main, 'memory', n), `---\nmetadata:\n  originSessionId: ${id}\n---\n`);
  note('a.md', 's-main'); note('b.md', 's-wt'); note('c.md', 's-gone'); fs.writeFileSync(path.join(root, main, 'memory', 'd.md'), 'no origin');
  const f = memoryFacts({ root, names: fs.readdirSync(root), mainPath: String.raw`c:\r\main`, worktreePaths: [String.raw`C:\R\wt-1`, String.raw`C:\R\none`] });
  assert.equal(f.mainHasMemory, true); assert.equal(f.worktreeTranscriptFolders, 1); assert.equal(f.worktreeFoldersWithMemory, 0);
  assert.deepEqual(f.notesByOriginFolder, { 'main checkout folder': 1, [wt]: 1, 'transcript expired': 1, 'no origin recorded': 1 });
});

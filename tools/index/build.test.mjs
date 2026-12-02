// Tests for tools/index/build.mjs (plan 070 slice 1). Offline, temp folders only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { planTree, writeTree, START, END } from './build.mjs';

const T = { timeout: 5000 };

function tree(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-index-'));
  for (const [rel, body] of Object.entries(files)) {
    const abs = path.join(root, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, body);
  }
  return root;
}
const read = (root, rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('lists folders first with entry counts, then files with their title and when-line', T, () => {
  const root = tree({
    'docs/b.md': '# Beta doc\n\n> Load this when you need beta.\n',
    'docs/a.md': '---\ntitle: Alpha entry\nwhen: you need alpha\n---\nbody\n',
    'docs/sub/c.md': '# C\n\n> Load this when c.\n',
    'docs/sub/d.md': '# D\n\n> Load when d is needed.\n',
  });
  writeTree(planTree({ root, scopes: ['docs'] }));
  const idx = read(root, 'docs/INDEX.md');
  const lines = idx.split(START)[1].split(END)[0].trim().split('\n');
  assert.deepEqual(lines, [
    '- [sub/](sub/INDEX.md) — C, D · 2 entries',
    '- [Alpha entry](a.md) — you need alpha',
    '- [Beta doc](b.md) — you need beta.',
  ]);
  assert.match(idx, /^# docs\n\n> Load this when /);
  assert.ok(fs.existsSync(path.join(root, 'docs/sub/INDEX.md')));
});

test('keeps the hand-written head and rewrites only between the markers', T, () => {
  const root = tree({
    'docs/a.md': '# A\n\n> Load this when a.\n',
    'docs/INDEX.md': `# Router\n\nAsk here first.\n\n${START}\n- stale line\n${END}\n`,
  });
  writeTree(planTree({ root, scopes: ['docs'] }));
  const idx = read(root, 'docs/INDEX.md');
  assert.match(idx, /^# Router\n\nAsk here first\.\n\n/);
  assert.doesNotMatch(idx, /stale line/);
  assert.match(idx, /- \[A\]\(a\.md\) — a\./);
});

test('a subfolder summary comes from its index head quote line when it has one', T, () => {
  const root = tree({
    'docs/sub/INDEX.md': `# Sub\n\n> Holds the sub things.\n\n${START}\n${END}\n`,
    'docs/sub/x.md': '# X\n\n> Load this when x.\n',
  });
  writeTree(planTree({ root, scopes: ['docs'] }));
  assert.match(read(root, 'docs/INDEX.md'), /- \[sub\/\]\(sub\/INDEX\.md\) — Holds the sub things\. · 1 entry/);
});

test('check mode: stale after a new doc, clean after a build', T, () => {
  const root = tree({ 'docs/a.md': '# A\n\n> Load this when a.\n' });
  writeTree(planTree({ root, scopes: ['docs'] }));
  assert.deepEqual(planTree({ root, scopes: ['docs'] }).indexes.filter((i) => i.stale), []);
  fs.writeFileSync(path.join(root, 'docs/b.md'), '# B\n\n> Load this when b.\n');
  const stale = planTree({ root, scopes: ['docs'] }).indexes.filter((i) => i.stale).map((i) => i.rel);
  assert.deepEqual(stale, ['docs/INDEX.md']);
});

test('warns on an index over the line target and on a leaf deeper than the hop target', T, () => {
  const files = {};
  for (let i = 0; i < 4; i++) files[`docs/f${i}.md`] = `# F${i}\n\n> Load this when f${i}.\n`;
  files['docs/a/b/c/d/deep.md'] = '# Deep\n\n> Load this when deep.\n';
  const plan = planTree({ root: tree(files), scopes: ['docs'], maxLines: 3, maxDepth: 3 });
  assert.ok(plan.warnings.some((w) => /docs\/INDEX\.md: 5 lines, over 3; split this folder/.test(w)));
  assert.ok(plan.warnings.some((w) => /docs\/a\/b\/c\/d\/: 1 entry 5 hops below docs, over 3/.test(w)));
});

test('skips archive folders and never lists INDEX.md or README.md as entries', T, () => {
  const root = tree({
    'docs/README.md': '# How to add docs here\n',
    'docs/a.md': '# A\n\n> Load this when a.\n',
    'docs/archive/old.md': '# Old\n',
  });
  writeTree(planTree({ root, scopes: ['docs'] }));
  const block = read(root, 'docs/INDEX.md').split(START)[1].split(END)[0];
  assert.doesNotMatch(block, /README|archive|INDEX/);
  assert.ok(!fs.existsSync(path.join(root, 'docs/archive/INDEX.md')));
});

test('a SKILL.md-style description is the when-text when there is no load line', T, () => {
  const root = tree({ 'docs/s.md': '---\nname: s\ndescription: "Use when the build breaks. Do not use when green."\n---\n# S\n' });
  writeTree(planTree({ root, scopes: ['docs'] }));
  assert.match(read(root, 'docs/INDEX.md'), /- \[S\]\(s\.md\) — Use when the build breaks\. Do not use when green\./);
});

test('a plain "Read when:" line is the when-text without its label; else the first paragraph after the title', T, () => {
  const root = tree({
    'docs/r.md': '# R\n\nRead when: the run reaches Finish.\n\nMore.\n',
    'docs/q.md': 'tier: balanced\n# Q brief\n\nRendered by the caller. Second sentence.\n',
  });
  writeTree(planTree({ root, scopes: ['docs'] }));
  const idx = read(root, 'docs/INDEX.md');
  assert.match(idx, /- \[R\]\(r\.md\) — the run reaches Finish\.\n/);
  assert.match(idx, /- \[Q brief\]\(q\.md\) — Rendered by the caller\.\n/);
});

test('a curated index (no markers) is never rewritten, and is stale only when it misses a child', T, () => {
  const root = tree({
    'docs/a.md': '# A\n',
    'docs/sub/x.md': '# X\n',
    'docs/INDEX.md': '# Hand made\n\n| [a.md](a.md) | a |\n| [sub/](sub/INDEX.md) | sub |\n',
  });
  let plan = planTree({ root, scopes: ['docs'] });
  assert.deepEqual(plan.indexes.filter((i) => i.stale).map((i) => i.rel), ['docs/sub/INDEX.md']);
  writeTree(plan);
  assert.equal(read(root, 'docs/INDEX.md'), '# Hand made\n\n| [a.md](a.md) | a |\n| [sub/](sub/INDEX.md) | sub |\n');
  fs.writeFileSync(path.join(root, 'docs/b.md'), '# B\n');
  plan = planTree({ root, scopes: ['docs'] });
  assert.ok(plan.errors.some((e) => /docs\/INDEX\.md: curated index does not link b\.md/.test(e)));
  assert.equal(plan.indexes.find((i) => i.rel === 'docs/INDEX.md').stale, true);
});

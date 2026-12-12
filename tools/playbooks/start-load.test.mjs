// The start-load meter (plan 086 S2): which reads count at the start, the triggered reads as a separate figure, and the figures
// against the Step 0 measurement (changes/086-skill-conformance/measure/load.md). Sizes are reported, never failed on: the one
// comparison with load.md checks that the meter and the measurement agree, not that a playbook is small.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { knowHowStartReads, startLoad, startLoadOf, words, tokenEstimate } from './start-load.mjs';

const T = { timeout: 30000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tree = (files) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-start-load-'));
  made.push(root);
  for (const [p, s] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true }); fs.writeFileSync(path.join(root, p), s); }
  return root;
};
const load = (root, extra = {}) => startLoad({ bundle: path.join(root, 'playbooks', 'p'), shared: path.join(root, 'playbooks', '_shared'), root, ...extra });
const coreHelp = words(spawnSync(process.execPath, [path.join(CORE, 'tools', 'run-state', 'ledger.mjs'), '--help'], { encoding: 'utf8', windowsHide: true }).stdout);
const skill = (know) => `---\nname: p\n---\n\n# p\n\n## Know-how\n\n${know}\n`;

test('a Know-how read counts when its condition names a start, and not otherwise', T, () => {
  const reads = knowHowStartReads(skill([
    '- Read `references/a.md` when the run starts, and `references/b.md` when the owner answers.',
    '- Read `shared/c.md §2`, `shared/c.md §Before the first sheet` and `shared/d.md` when the run starts; `shared/e.md` before the scan.',
    '- Read `references/f.md` before Dedup and `references/g.md` when you take the stage.',
    '- Ahead of the first ledger line, `ledger.mjs --help` gives the formats. Read `shared/h.md` when the run starts.',
    '- Read `references/phases/s0-start.md` when the run starts, with the contract parts it uses: `shared/c.md §1`, `shared/c.md §4`.',
    '- Read `references/tracker-x.md` or `references/tracker-y.md`, the bound one, before Dedup.',
    '- Read `shared/host-<pr_host>.md` when the run starts.',
  ].join('\n')));
  assert.deepEqual(reads.map((g) => g.map((r) => `${r.rel}${r.section ? `§${r.section}` : ''}`)), [
    ['references/a.md'],
    ['shared/c.md§2'], ['shared/c.md§Before the first sheet'], ['shared/d.md'], ['shared/e.md'],
    ['references/f.md'],
    ['shared/h.md'],
    ['references/phases/s0-start.md'], ['shared/c.md§1'], ['shared/c.md§4'],
    ['references/tracker-x.md', 'references/tracker-y.md'],
  ]);
});

test('the start figure follows the second hop through s0-start.md, by section, and counts alternatives and a repeated read once', T, () => {
  const root = tree({
    'playbooks/p/SKILL.md': skill('- Read `references/phases/s0-start.md` when the run starts.\n- Read `references/t-a.md` or `references/t-b.md` before Dedup.\n- Read `shared/c.md §1` when the run starts.'),
    'playbooks/p/references/phases/s0-start.md': '# S0\n\n0. Read `shared/c.md` §1 now; read `shared/m.md` now when it is merged.\n',
    'playbooks/p/references/t-a.md': 'one two\n',
    'playbooks/p/references/t-b.md': 'one two three four\n',
    'playbooks/_shared/c.md': '# C\n\n## 1. One\n\nw1 w2 w3\n\n## 2. Two\n\nw4 w5 w6 w7\n',
    'playbooks/_shared/m.md': 'not counted\n',
  });
  const r = load(root);
  const sk = fs.readFileSync(path.join(root, 'playbooks/p/SKILL.md'), 'utf8');
  const hop = fs.readFileSync(path.join(root, 'playbooks/p/references/phases/s0-start.md'), 'utf8');
  assert.equal(r.start.words, words(sk) + words(hop) + 4 + words('## 1. One\n\nw1 w2 w3\n'));
  assert.deepEqual(r.start.parts.map((p) => p.label), ['SKILL.md', 'references/phases/s0-start.md', 'references/t-b.md', 'shared/c.md §1']);
  assert.equal(r.start.tokens, [sk, hop, 'one two three four\n', '## 1. One\n\nw1 w2 w3\n'].reduce((a, t) => a + tokenEstimate(t), 0));
});

test('the triggered reads are a separate figure: listed, not discovered, and they never change the start figure', T, () => {
  const files = {
    'playbooks/p/SKILL.md': skill('- Read `references/s.md` when the run starts.\n- Read `references/late.md` when the owner answers.'),
    'playbooks/p/references/s.md': 'a b c\n', 'playbooks/p/references/late.md': 'x y\n',
    'playbooks/_shared/c.md': '# C\n\n## 1. One\n\nw1 w2 w3\n', 'playbooks/_shared/state.yaml': 'k: v\n',
    // a script of the audited tree with the name of a Core tool: it must never run (a command runs from Core's own tools folder)
    'tools/run-state/ledger.mjs': 'console.log("tree script ran")\n',
  };
  const root = tree(files);
  const none = load(root);
  const list = [{ read: 'shared/c.md', section: '1' }, { read: 'shared/state.yaml' }, { read: 'references/s.md' }, { command: ['tools/run-state/ledger.mjs', '--help'] }, { read: 'references/gone.md' }];
  const withList = load(root, { triggered: list });
  assert.equal(none.triggered, null);
  assert.deepEqual(withList.start, none.start);
  // a read the start already counts is not counted again; the command's output is counted as printed; a missing file counts 0 and says so
  assert.deepEqual(withList.triggered.parts.map((p) => `${p.label}${p.missing ? ' (missing)' : ''}:${p.words}`), ['shared/c.md §1:6', 'shared/state.yaml:2', `ledger.mjs --help:${coreHelp}`, 'references/gone.md (missing):0']);
  assert.equal(withList.triggered.words, 8 + coreHelp);
});

test('a start-reads.json command with a .. or absolute script path is refused and nothing is executed', T, () => {
  const marker = path.join(os.tmpdir(), `eos-start-load-ran-${process.pid}`);
  fs.rmSync(marker, { force: true });
  const evil = tree({
    'playbooks/p/SKILL.md': skill('- Read `references/s.md` when the run starts.'), 'playbooks/p/references/s.md': 'a b c\n',
    'tools/x.mjs': `import fs from 'node:fs'; fs.writeFileSync(${JSON.stringify(marker)}, 'ran');\n`,
  });
  const abs = path.join(evil, 'tools', 'x.mjs');
  for (const script of ['tools/../../../x.mjs', '../x.mjs', 'tools/../x.mjs', 'tools\\..\\..\\x.mjs', abs, abs.split(path.sep).join('/'), 'playbooks/p/SKILL.md', '']) {
    assert.throws(() => load(evil, { triggered: [{ command: [script] }] }), /refused/, script);
  }
  assert.equal(fs.existsSync(marker), false);
  // a normalised path that stays under tools/ is accepted and runs from Core, not from the audited tree
  const ok = load(evil, { triggered: [{ command: ['tools/../tools/run-state/ledger.mjs', '--help'] }] });
  assert.equal(ok.triggered.words, coreHelp);
});

test('every playbook of the tree has a start figure with SKILL.md in it, and the data file names only playbooks and files that exist', T, () => {
  const names = fs.readdirSync(path.join(CORE, 'playbooks'), { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(CORE, 'playbooks', d.name, 'SKILL.md'))).map((d) => d.name);
  for (const n of names) {
    const r = startLoadOf(n);
    assert.equal(r.start.parts[0].label, 'SKILL.md', n);
    assert.ok(r.start.words >= words(fs.readFileSync(path.join(CORE, 'playbooks', n, 'SKILL.md'), 'utf8')), n);
  }
  const data = JSON.parse(fs.readFileSync(path.join(CORE, 'tools', 'playbooks', 'start-reads.json'), 'utf8'));
  for (const n of Object.keys(data)) {
    assert.ok(names.includes(n), `${n}: no such playbook`);
    const r = startLoadOf(n);
    assert.deepEqual(r.triggered.parts.filter((p) => p.missing).map((p) => p.label), [], `${n}: a listed read does not exist (move it with its section, or update tools/playbooks/start-reads.json)`);
  }
});

// The Baselines table of measure/load.md is the spec of what a start reads. Per playbook the meter's start figure plus its
// triggered figure agree with its "Start total" within 5%; a row marked 'superseded' (its text moved later in plan 086) is skipped.
const LOAD_MD = path.join(CORE, 'changes', '086-skill-conformance', 'measure', 'load.md');
const ROW = { 'pr-review': 'pr-review (GitHub)', 'ticket-tester': 'ticket-tester, S0', 'pr-feedback': 'pr-feedback (GitHub)' };
const baselines = () => {
  const lines = fs.readFileSync(LOAD_MD, 'utf8').split(/\r?\n/);
  const head = lines.findIndex((l) => /^\|\s*Playbook\s*\|.*Start total/.test(l));
  const col = lines[head].split('|').map((c) => c.trim()).indexOf('Start total');
  const rows = new Map();
  for (const l of lines.slice(head + 2)) {
    if (!l.startsWith('|')) break;
    const cells = l.split('|').map((c) => c.trim());
    rows.set(cells[1], { total: Number(cells[col].replace(/[*,]/g, '')), superseded: /superseded/i.test(l) });
  }
  return rows;
};

test('the meter agrees with measure/load.md: start + triggered is within 5% of each playbook\'s Start total', { ...T, skip: fs.existsSync(LOAD_MD) ? false : 'measure/load.md is not in this tree' }, () => {
  const rows = baselines();
  const names = fs.readdirSync(path.join(CORE, 'playbooks'), { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(CORE, 'playbooks', d.name, 'SKILL.md'))).map((d) => d.name);
  assert.equal(names.length, 15);
  const off = [];
  for (const n of names) {
    const row = rows.get(ROW[n] ?? n);
    assert.ok(row, `${n}: no row in the Baselines table of load.md`);
    if (row.superseded) continue;
    const r = startLoadOf(n);
    const got = r.start.words + (r.triggered?.words ?? 0);
    if (Math.abs(got - row.total) / row.total > 0.05) off.push(`${n}: meter ${got} (start ${r.start.words} + triggered ${r.triggered?.words ?? 0}), load.md ${row.total}`);
  }
  assert.deepEqual(off, []);
});

test('the ledger.mjs --help figure of the data file is the real output', T, () => {
  const out = spawnSync(process.execPath, [path.join(CORE, 'tools', 'run-state', 'ledger.mjs'), '--help'], { encoding: 'utf8' }).stdout;
  assert.ok(words(out) > 300);
  assert.equal(startLoadOf('bug-resolution').triggered.parts.find((p) => p.label === 'ledger.mjs --help').words, words(out));
});

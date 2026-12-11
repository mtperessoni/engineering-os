// Plan 085 S6a: Ship and Finish run from a fresh session (plan 083 measured them rerunning on a full context). The handoff,
// `shared/resume.md` §6, must name every run record those phases read, so a session that never saw the earlier phases
// lacks nothing. The inputs are derived from each playbook's own text (its Done when, its Ship and Finish phases, the Know-how
// lines and reference sections for them, and its ship sheet), never listed here; no wording is pinned. Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const T = { timeout: 10000 };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PLAYBOOKS = ['bug-resolution', 'feature-development'];
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');

/** The `## ` sections of a Markdown text whose heading matches `re`, joined. */
const sections = (text, re) => text.split(/\n(?=## )/).filter((s) => re.test(s.split('\n')[0])).join('\n');
/** The list lines of the `## Know-how` section. */
const knowHow = (skill) => sections(skill, /^## Know-how\s*$/).split('\n').filter((l) => /^\s*[-*]\s/.test(l));
/** Every backticked file path (a ` §n` inside the backticks dropped), placeholders (`{x}`, `<x>`) as `*`. */
const paths = (text) => [...text.matchAll(/`([^`\s]+\.(?:md|ya?ml|txt|jsonl))(?:\s+§[^`]*)?`/g)]
  .map((m) => m[1].replace(/\{[^}]*\}|<[^>]*>/g, '*'));
// The run records a tool named in Done when reads (tools/run-state/checks.mjs, verify.mjs, ledger.mjs). A tool or subcommand
// that is not here fails the test, so a new proof check cannot reach Done when without its input reaching the handoff.
const TOOL_READS = {
  'checks.mjs ac': ['intake.md', 'verification/ac-matrix.md', 'evidence/final.md'],
  'checks.mjs design': ['intake.md', 'verification/design-parity.md', 'verification/ac-matrix.md'],
  'checks.mjs g1': ['intake.md', 'evidence/G1.md'],
  'checks.mjs g4': ['evidence/final.md', 'evidence/G1.md', 'state.yaml'],
  'checks.mjs proof': ['evidence/final.md', 'verification/ac-matrix.md', 'verification/design-parity.md', 'ledger.jsonl'],
  'checks.mjs review': ['ledger.jsonl', 'state.yaml'],
  'checks.mjs outward': ['ledger.jsonl'],
  'checks.mjs files': ['approved-files.txt'],
  'checks.mjs render': [],
  'verify.mjs checks': ['evidence/final.md', 'state.yaml'],
  'verify.mjs suite': ['evidence/final.md', 'state.yaml'],
  'verify.mjs': ['evidence/final.md', 'state.yaml'],
  'ledger.mjs append': ['ledger.jsonl', 'state.yaml'],
  'ledger.mjs': ['ledger.jsonl', 'state.yaml'],
};
const KNOW_HOW = /^(?:shared|assets|references)\//;
const PH = (s) => s.replace(/\{[^}]*\}|<[^>]*>/g, '*');
/** Every backticked run folder (`evidence/repro/`), placeholders as `*`. */
const dirs = (text) => [...text.matchAll(/`([\w.<>{}-]+(?:\/[\w.<>{}-]+)*\/)`/g)].map((m) => PH(m[1]));
/** Every evidence ID (`E-S20`, `E-S5-<n>`, `E-<step>-dev-<n>`), placeholders as `*`. */
const ids = (text) => [...text.matchAll(/\bE-[\w.<>{}-]*[\w>}]/g)].map((m) => PH(m[0]));

/** What the Ship and Finish phases of a playbook read: { records, knowHow, unknownTools }. */
function shipInputs(pb) {
  const dir = `playbooks/${pb}`;
  const skill = read(`${dir}/SKILL.md`);
  const lines = knowHow(skill);
  const done = sections(skill, /^## Done when/);
  let text = [done, sections(skill, /^## .*\bShip\b|^## Finish/), ...lines.filter((l) => /\bship|\bfinish|outward/i.test(l)), read(`${dir}/assets/ship.md`)].join('\n');
  // A reference the Know-how names may hold the Ship and Finish know-how in sections of those names.
  for (const rel of new Set(lines.flatMap(paths).filter((p) => p.startsWith('references/')))) text += `\n${sections(read(`${dir}/${rel}`), /\bShip\b|\bFinish\b/)}`;
  const found = paths(text).filter((p) => p !== 'SKILL.md' && !p.includes('../'));
  const records = new Set(found.filter((p) => !KNOW_HOW.test(p)));
  const unknownTools = [];
  for (const m of done.matchAll(/`((?:checks|verify|ledger)\.mjs)(?: (\w+))?[^`]*`/g)) {
    // checks.mjs is known only by its subcommand; verify.mjs and ledger.mjs fall back to the tool's own reads.
    const key = [`${m[1]} ${m[2]}`, m[1] === 'checks.mjs' ? null : m[1]].find((k) => k && TOOL_READS[k]);
    if (!key) { unknownTools.push(`${m[1]} ${m[2] ?? ''}`.trim()); continue; }
    for (const r of TOOL_READS[key]) records.add(r);
  }
  // The evidence lines these phases cite, less the ones they write themselves: their own gate's (from the Ship heading) and Finish's.
  const gate = /^## .*\bShip\b.*\((G[\w.-]*\w)\)/m.exec(skill)?.[1];
  const own = (id) => (gate && (id === `E-${gate}` || id.startsWith(`E-${gate}-`))) || /^E-Finish\b/.test(id);
  return { records: [...records].sort(), knowHow: [...new Set(found.filter((p) => KNOW_HOW.test(p)))].sort(), unknownTools,
    dirs: [...new Set(dirs(text).filter((d) => !KNOW_HOW.test(d)))].sort(), ids: [...new Set(ids(text).filter((id) => !own(id)))].sort(), gate };
}

const handoff = () => sections(read('playbooks/_shared/resume.md'), /^## 6\./);

test('S6a: resume.md has the handoff section the Know-how of both playbooks points to', T, () => {
  assert.ok(handoff().trim(), 'shared/resume.md has a `## 6.` section: the handoff Ship and Finish resume from');
  for (const pb of PLAYBOOKS) {
    const lines = knowHow(read(`playbooks/${pb}/SKILL.md`));
    assert.ok(lines.some((l) => l.includes('`shared/resume.md §6`')), `${pb}: a Know-how line names \`shared/resume.md §6\``);
  }
});

for (const pb of PLAYBOOKS) {
  test(`S6a: ${pb}: the handoff names every run record its Ship and Finish read`, T, () => {
    const { records, unknownTools } = shipInputs(pb);
    assert.deepEqual(unknownTools, [], `${pb}: a tool in Done when that this test cannot map to its inputs: add what it reads to TOOL_READS`);
    assert.ok(records.length >= 5, `${pb}: the derivation found the ship inputs (${records.join(', ')})`);
    const named = new Set(paths(handoff()));
    const missing = records.filter((r) => !named.has(r));
    assert.deepEqual(missing, [], `${pb}: shared/resume.md §6 does not name ${missing.join(', ')}`);
  });

  test(`S6a: ${pb}: the handoff names every run folder and evidence line its Ship and Finish cite (review F8)`, T, () => {
    const { dirs: folders, ids: cited, gate } = shipInputs(pb);
    assert.ok(gate, `${pb}: the Ship heading names its gate`);
    const text = handoff();
    const named = new Set([...dirs(text), ...paths(text)]);
    const missingDirs = folders.filter((d) => ![...named].some((n) => n.startsWith(d)));
    assert.deepEqual(missingDirs, [], `${pb}: shared/resume.md §6 names nothing in ${missingDirs.join(', ')}`);
    const have = new Set(ids(text));
    const missingIds = cited.filter((id) => !have.has(id));
    assert.deepEqual(missingIds, [], `${pb}: shared/resume.md §6 does not name ${missingIds.join(', ')}`);
  });

  test(`S6a: ${pb}: every know-how file its Ship and Finish name exists, so a fresh session can read it`, T, () => {
    const { knowHow: files } = shipInputs(pb);
    assert.ok(files.length, `${pb}: the derivation found the ship know-how`);
    for (const f of files.filter((x) => !x.includes('*'))) {
      const abs = f.startsWith('shared/') ? path.join(ROOT, 'playbooks', '_shared', f.slice(7)) : path.join(ROOT, 'playbooks', pb, f);
      assert.ok(fs.existsSync(abs), `${pb}: ${f} is named for Ship or Finish and does not exist`);
    }
  });
}

test('S6a: the derivation sees a record the handoff would lack, so the check is not vacuous', T, () => {
  const text = 'Done when `checks.mjs ac` and `evidence/new-proof.md`';
  assert.deepEqual(paths(text), ['evidence/new-proof.md']);
  assert.ok(!paths(handoff()).includes('evidence/new-proof.md'));
  assert.deepEqual(paths('`ship/pr-{repository}.md` and `ship/pr-<repo>.md`'), ['ship/pr-*.md', 'ship/pr-*.md'], 'placeholders compare alike');
  assert.deepEqual(dirs('the copy in `evidence/repro/`, not `evidence/final.md`'), ['evidence/repro/']);
  assert.deepEqual(ids('({label}, E-S3); the footing `E-S5-<n>`; R-SAFE-01 and EFF-09 are not evidence'), ['E-S3', 'E-S5-*']);
});

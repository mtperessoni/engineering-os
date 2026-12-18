// Plan 085 S7b: e2e-kit, product, product-ticket and product-html in the target shape. Structure and guards only
// (outcome-contract §6): the frontmatter trigger with its neighbour, the contract pieces in order, each hard limit's
// mechanism named, each proof bar named, the stops and their caps, every Know-how read present on disk, no phase files,
// and the lanes and gates the cockpit reads for product. No sentence of method is pinned.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { knowHowRows } from './phase.mjs';
import { phasesOf } from '../cockpit/sources/core.mjs';

const T = { timeout: 5000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const skill = (pb) => fs.readFileSync(path.join(CORE, 'playbooks', pb, 'SKILL.md'), 'utf8');
const section = (text, name) => text.split(new RegExp(`^## ${name}\\r?$`, 'm'))[1]?.split(/^## /m)[0] ?? '';

// The mechanism each playbook's hard limits name: a tool, a hook, a permission rule or a test that holds the limit.
const SKILLS = {
  'e2e-kit': ['`.gitignore`', 'scrub reporter', '`ask` rule', 'e2e-kit-skill.test.mjs'],
  product: ['tools/hooks/guard.mjs', '[R-OUT-01]'],
  'product-ticket': ['check.mjs pointers', 'ask rules'],
  'product-html': ['Held by the renderer', 'tools/install-skill.mjs'],
};

for (const [pb, mechanisms] of Object.entries(SKILLS)) {
  test(`${pb}: the description says what it produces, when to use it and the neighbour that takes a near miss`, T, () => {
    const head = /^---\r?\n([\s\S]*?)\r?\n---/.exec(skill(pb))?.[1] ?? '';
    assert.match(head, new RegExp(`^name: ${pb}$`, 'm'));
    assert.match(head, /Use when/);
    assert.match(head, /Do not use when/);
    assert.match(head, /eos-main-tier: "/, 'the tier a tool reads');
  });

  test(`${pb}: the contract comes first, in order, with Know-how and an Example after it`, T, () => {
    const heads = skill(pb).split(/\r?\n/).filter((l) => /^## /.test(l)).map((l) => l.slice(3).trim());
    const at = (h) => heads.indexOf(h);
    for (const h of ['Done when', 'Hard limits', 'Gotchas', 'Stops', 'Know-how', 'Example']) assert.ok(at(h) >= 0, `${pb}: ## ${h}`);
    assert.ok(at('Done when') < at('Hard limits') && at('Hard limits') < at('Gotchas') && at('Gotchas') < at('Stops'), `${pb}: contract order`);
    assert.match(skill(pb), /\*\*Goal\.\*\*/);
  });

  test(`${pb}: each hard limit's mechanism is named, every Know-how read exists, and no phase files are left`, T, () => {
    const limits = section(skill(pb), 'Hard limits');
    for (const m of mechanisms) assert.ok(limits.includes(m), `${pb}: ${m}`);
    const reads = knowHowRows(skill(pb))?.[0].reads ?? [];
    // product-html is exempt: its renderer holds everything a render needs, so it declares no read.
    if (pb !== 'product-html') assert.ok(reads.length > 0, `${pb}: declares its reads`);
    for (const r of reads) {
      const file = r.rel.startsWith('shared/') ? path.join(CORE, 'playbooks', '_shared', r.rel.slice(7)) : path.join(CORE, 'playbooks', pb, r.rel);
      assert.ok(fs.existsSync(file), `${pb}: ${r.rel}`);
    }
    assert.ok(!fs.existsSync(path.join(CORE, 'playbooks', pb, 'references', 'phases')), `${pb}: no phase files`);
  });

  test(`${pb}: it ignores --hyper`, T, () => {
    assert.match(section(skill(pb), 'Stops'), /ignores `--hyper`/);
  });
}

test('product: the three proof bars are in Done when, and the review caps stand at G2.1 and per wave', T, () => {
  const done = section(skill('product'), 'Done when');
  for (const bar of ['P-AC', 'P-DESIGN', 'P-REGRESSION']) assert.ok(done.includes(bar), bar);
  const stops = section(skill('product'), 'Stops');
  assert.match(stops, /G2\.1[^\n]*at most 2 review rounds/);
  assert.match(stops, /G3\.1[^\n]*one review covers the combined diff of the waves, at most 2 rounds/); // plan 103: one review over the waves, the delivery contract's loop brake
  const rb = fs.readFileSync(path.join(CORE, 'playbooks', '_shared', 'review-brief.md'), 'utf8'); // plan 103: one cap for every playbook, the contract's §3
  assert.match(rb, /`shared\/delivery-contract\.md` §3/);
  assert.match(rb, /`product`[^\n]*G2\.1[^\n]*one review over the combined diff of the waves/);
});

test('product: the cockpit draws its lanes and finds each gate in its phase', T, () => {
  const ph = phasesOf(CORE).product;
  assert.deepEqual(ph.lanes.map((l) => l.key), ['S0', 'P1', 'P2', 'P3', 'F']);
  assert.deepEqual(ph.gates, { 'G1.9': 'P1', 'G2.1': 'P2', 'G3.1': 'P3' });
});

test('e2e-kit: the G-KIT sheet comes before any write, and the Kit retro keeps its home', T, () => {
  const s = skill('e2e-kit');
  // Plan 086 S6: the order's validating edge is one sentence in Stops; the build steps stay ordered in modes.md §2.
  assert.match(section(s, 'Stops'), /Nothing is scaffolded, installed or written before the G-KIT yes/);
  const modes = fs.readFileSync(path.join(CORE, 'playbooks', 'e2e-kit', 'references', 'modes.md'), 'utf8');
  assert.ok(modes.indexOf('**G-KIT sheet**') >= 0 && modes.indexOf('**G-KIT sheet**') < modes.indexOf('**Scaffold**'));
  assert.ok(fs.existsSync(path.join(CORE, 'playbooks', 'e2e-kit', 'references', 'retro.md')));
  assert.match(fs.readFileSync(path.join(CORE, 'playbooks', '_shared', 'dod.md'), 'utf8'), /e2e-kit\/references\/retro\.md/);
});

test('product-ticket: the gate has a reader that is not the author, and the redraft loop has a cap', T, () => {
  assert.match(section(skill('product-ticket'), 'Done when'), /a reader that is not the author/);
  assert.match(section(skill('product-ticket'), 'Stops'), /after \d+ drafts/);
});

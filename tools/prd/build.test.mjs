// Tests for tools/prd/build.mjs (offline; every fixture is a temp folder removed after the run).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { renderMarkdown, collectRules, parseOwnerRules, build } from './build.mjs';

const T = { timeout: 30000 };
const SCRIPT = path.join(import.meta.dirname, 'build.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-prd-'));
  made.push(d);
  return d;
};
const write = (root, files) => {
  for (const [rel, text] of Object.entries(files)) {
    const f = path.join(root, rel);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, text);
  }
};

const RULES_MD = [
  '# Reproduce',
  '',
  '> Load this when you change how a reproduction is judged.',
  '',
  '| ID | Rule | Why | Implemented in |',
  '|---|---|---|---|',
  '| BUG-P1-01 | The test fails at the base for the reported reason. | A red for another reason proves nothing. | SKILL step 9 |',
  '| BUG-P1-02 | Nothing tracked changes before G2 [R-SCOPE-01]. | The owner decides first. | SKILL S0 |',
  '',
].join('\n');

test('renders headings, paragraphs, nested lists, code and escapes HTML', T, () => {
  const md = '# Title\n\nSome *text* with **bold**, `a<b>` and <tag>.\n\n- one\n  - nested\n- two\n\n1. first\n2. second\n\n```text\n<raw> & more\n```\n';
  const { html, title } = renderMarkdown(md);
  assert.equal(title, 'Title');
  assert.match(html, /<h1[^>]*>Title<\/h1>/);
  assert.match(html, /<em>text<\/em>/);
  assert.match(html, /<strong>bold<\/strong>/);
  assert.match(html, /<code>a&lt;b&gt;<\/code>/);
  assert.match(html, /&lt;tag&gt;/);
  assert.match(html, /<ul>\s*<li>one\s*<ul>\s*<li>nested<\/li>\s*<\/ul>\s*<\/li>\s*<li>two<\/li>\s*<\/ul>/);
  assert.match(html, /<ol>\s*<li>first<\/li>\s*<li>second<\/li>\s*<\/ol>/);
  assert.match(html, /<pre><code>&lt;raw&gt; &amp; more\n?<\/code><\/pre>/);
});

test('a rule table becomes rule cards with anchors, and its rules are collected', T, () => {
  const { html, rules } = renderMarkdown(RULES_MD);
  assert.match(html, /<article class="rule" id="BUG-P1-01"/);
  assert.match(html, /The test fails at the base for the reported reason\./);
  assert.match(html, /class="why"[^>]*>.*A red for another reason proves nothing\./s);
  assert.match(html, /class="impl"[^>]*>SKILL step 9/);
  assert.deepEqual(rules.map((r) => r.id), ['BUG-P1-01', 'BUG-P1-02']);
  assert.equal(rules[0].why, 'A red for another reason proves nothing.');
  assert.deepEqual(collectRules(RULES_MD).map((r) => r.id), ['BUG-P1-01', 'BUG-P1-02']);
});

test('the load-when quote becomes a callout', T, () => {
  const { html } = renderMarkdown(RULES_MD);
  assert.match(html, /<aside class="load-when">/);
});

test('a gate table becomes gate cards with a badge per type', T, () => {
  const md = '| Gate | Type | Passes when | On fail |\n|---|---|---|---|\n| G2 | human | the owner answers items 1 to 3 | the run waits |\n| G1 | evidence | the test is red | reproduction sheet |\n';
  const { html } = renderMarkdown(md);
  assert.match(html, /<article class="gate gate-human" id="gate-G2"/);
  assert.match(html, /<span class="badge badge-human">human<\/span>/);
  assert.match(html, /<article class="gate gate-evidence" id="gate-G1"/);
});

test('a phase map becomes a flow strip with gate badges and links', T, () => {
  const md = '| Phase | What it produces | Gate | Detail |\n|---|---|---|---|\n| P1 Reproduce | a red test | G1 (evidence) | [P1](phases/1-reproduce.md) |\n| P3 Map the fixes | the go-ahead sheet | G2 (human) | [P3](phases/3-map-fixes.md) |\n| P4 Fix | the fix | none | [P4](phases/4-fix.md) |\n';
  const { html } = renderMarkdown(md);
  assert.match(html, /<ol class="flow">/);
  assert.match(html, /<a class="step" href="phases\/1-reproduce\.html">/);
  assert.match(html, /<span class="badge badge-human">G2<\/span>/);
  assert.match(html, /<span class="badge badge-evidence">G1<\/span>/);
  assert.doesNotMatch(html, /badge[^"]*">none</);
});

test('relative .md links become .html links; external links stay', T, () => {
  const { html, links } = renderMarkdown('[a](routing.md#x) [b](../_shared/gates.md) [c](https://example.com/a.md)');
  assert.match(html, /href="routing\.html#x"/);
  assert.match(html, /href="\.\.\/_shared\/gates\.html"/);
  assert.match(html, /href="https:\/\/example\.com\/a\.md"/);
  assert.deepEqual(links, ['routing.md', '../_shared/gates.md']);
});

test('owner rule IDs become chips with their text as tooltip', T, () => {
  const owner = parseOwnerRules('R-SCOPE-01: Before the first edit, get the yes.\nR-OUT-01: No push.\n');
  assert.equal(owner.get('R-OUT-01'), 'No push.');
  const { html } = renderMarkdown('See [R-SCOPE-01] and R-OUT-01.', { ownerRules: owner });
  assert.match(html, /<abbr class="owner-rule" title="Before the first edit, get the yes\.">R-SCOPE-01<\/abbr>/);
  assert.match(html, /<abbr class="owner-rule" title="No push\.">R-OUT-01<\/abbr>/);
});

test('PRD rule references link to their page; unknown references are reported', T, () => {
  const ruleIndex = new Map([['BUG-P1-01', 'bug-resolution/phases/1-reproduce.html']]);
  const { html, refs } = renderMarkdown('Follows BUG-P1-01 and BUG-P9-99.', { ruleIndex, pageHref: 'bug-resolution/cases.html' });
  assert.match(html, /<a class="rule-ref" href="phases\/1-reproduce\.html#BUG-P1-01">BUG-P1-01<\/a>/);
  assert.deepEqual(refs, ['BUG-P1-01', 'BUG-P9-99']);
});

test('a flow block becomes a flowchart with kinds, side branches and arrow labels', T, () => {
  const md = [
    '```flow',
    'start: A reported defect',
    'step: P1 Reproduce | a red test at the base',
    'check: Red for the reported reason? | G1 | yes',
    '  no -> owner: Reproduction sheet | unblock · stop',
    'owner: Go-ahead <sheet>',
    '  C -> end: Diagnosis report',
    'loop: back to the fix',
    'end: Closed',
    '```',
  ].join('\n');
  const { html, problems } = renderMarkdown(md);
  assert.deepEqual(problems, []);
  assert.match(html, /<figure class="flowchart">/);
  assert.match(html, /class="fc-node fc-start"/);
  assert.match(html, /class="fc-node fc-step"[\s\S]*?<strong>P1 Reproduce<\/strong>[\s\S]*?a red test at the base/);
  assert.match(html, /class="fc-node fc-check"/);
  assert.match(html, /class="fc-arrow"><span class="fc-alabel">yes<\/span>/);
  assert.match(html, /class="fc-branch"><span class="fc-blabel">no<\/span><div class="fc-node fc-owner"/);
  assert.match(html, /Go-ahead &lt;sheet&gt;/);
  assert.match(html, /class="fc-node fc-loop"/);
  assert.match(html, /<svg/);
});

test('a flow block reports unknown kinds and branches without a parent', T, () => {
  const { problems } = renderMarkdown('```flow\n  no -> end: orphan\nbogus: x\n```\n');
  assert.match(problems.join('\n'), /flow line 1: branch before any node/);
  assert.match(problems.join('\n'), /flow line 2: unknown kind "bogus"/);
});

test('an In and Out list becomes an input-phase-output band', T, () => {
  const { html } = renderMarkdown('# P1 Reproduce first\n\n- **In**: the ticket, the maps.\n- **Out**: a red test.\n');
  assert.match(html, /<div class="io">/);
  assert.match(html, /class="io-in"[\s\S]*the ticket, the maps\./);
  assert.match(html, /class="io-core"[\s\S]*P1 Reproduce first/);
  assert.match(html, /class="io-out"[\s\S]*a red test\./);
});

test('a cases table becomes if-then cards, and gate choices become chips', T, () => {
  const cases = renderMarkdown('| Case | What happens | Rules |\n|---|---|---|\n| The probe fails | tried locally | BUG-P1-03 |\n').html;
  assert.match(cases, /<article class="case">[\s\S]*class="if"[\s\S]*The probe fails[\s\S]*class="then"[\s\S]*tried locally/);
  const gate = renderMarkdown('| Gate | Type | Passes when | On fail | Owner choices |\n|---|---|---|---|---|\n| G2 | human | answered | waits | A go · B change · C stop |\n').html;
  assert.match(gate, /<span class="chip">A go<\/span><span class="chip">B change<\/span><span class="chip">C stop<\/span>/);
  assert.match(gate, /Owner decides/);
});

test('phase strip steps carry an icon', T, () => {
  const { html } = renderMarkdown('| Phase | What | Gate |\n|---|---|---|\n| P2 Diagnose | causes | none |\n');
  assert.match(html, /<span class="step-icon"><svg/);
});

test('a link label with inline code keeps the code', T, () => {
  const { html } = renderMarkdown('See [`SKILL.md`](../SKILL.md) now.');
  assert.match(html, /<a href="\.\.\/SKILL\.html"><code>SKILL\.md<\/code><\/a>/);
  assert.doesNotMatch(html, /undefined/);
});

test('a pipe inside a code span does not split a table cell; extra cells are a problem', T, () => {
  const md = '| ID | Rule | Why | Implemented in |\n|---|---|---|---|\n| BUG-P1-01 | Run `a | b` now. | Because. | SKILL step 1 |\n| BUG-P1-02 | One. | Two. | Three. | Four. |\n';
  const { rules, problems } = renderMarkdown(md);
  assert.equal(rules[0].rule, 'Run `a | b` now.');
  assert.equal(rules[0].impl, 'SKILL step 1');
  assert.match(problems.join('\n'), /BUG-P1-02: 5 cells, the header has 4/);
});

test('only http, https and mailto links become hrefs; other schemes are a problem', T, () => {
  const { html, problems } = renderMarkdown('[click](javascript:alert(1)) and [ok](https://example.com)');
  assert.doesNotMatch(html, /javascript:/);
  assert.match(html, /href="https:\/\/example\.com"/);
  assert.match(problems.join('\n'), /unsafe link scheme/);
});

test('phase-map rows check every link and rule reference', T, () => {
  const md = '# BUG-P1-01 title\n\n| Phase | What | Gate | Detail |\n|---|---|---|---|\n| P1 see BUG-P1-02 | [a](a.md) | none | [b](b.md) |\n\nLink [label BUG-P1-03](c.md).\n';
  const { links, refs, problems } = renderMarkdown(md);
  assert.deepEqual([...links].sort(), ['a.md', 'b.md', 'c.md']);
  assert.deepEqual([...refs].sort(), ['BUG-P1-01', 'BUG-P1-02', 'BUG-P1-03']);
  assert.match(problems.join('\n'), /phase row "P1 see BUG-P1-02": more than one link/);
});

test('the rules page resolves links in rule cells from the site root', T, () => {
  const src = tmp();
  const out = tmp();
  write(src, {
    'INDEX.md': '# PRDs\n',
    'bug/README.md': '# bug\n',
    'bug/phases/1-p.md': '# P\n\n| ID | Rule | Why | Implemented in |\n|---|---|---|---|\n| BUG-P1-01 | See [the overview](../README.md). | Why. | x |\n',
  });
  const r = build({ src, out, ownerRulesText: '' });
  assert.deepEqual(r.errors, []);
  const rules = fs.readFileSync(path.join(out, 'rules.html'), 'utf8');
  assert.match(rules, /<td>See <a href="bug\/README\.html">the overview<\/a>\.<\/td>/);
});

test('overview counts evidence and check gates apart', T, () => {
  const src = tmp();
  const out = tmp();
  write(src, {
    'INDEX.md': '# PRDs\n',
    'doc/README.md': '# doc\n\n> Load this when x.\n',
    'doc/phases/1-a.md': '# A\n\n| Gate | Type | Passes when | On fail |\n|---|---|---|---|\n| G1.1 | check | x | y |\n| G2.1 | evidence | x | y |\n| G3.1 | human | x | y |\n',
  });
  build({ src, out, ownerRulesText: '' });
  const readme = fs.readFileSync(path.join(out, 'doc/README.html'), 'utf8');
  assert.match(readme, /<b>1<\/b>\s*<span>owner decisions<\/span>/);
  assert.match(readme, /<b>1<\/b>\s*<span>evidence gates<\/span>/);
  assert.match(readme, /<b>1<\/b>\s*<span>check gates<\/span>/);
});

test('build writes a page per file, the rules page and the assets', T, () => {
  const src = tmp();
  const out = tmp();
  write(src, {
    'INDEX.md': '# PRDs\n\n> Load this when you start.\n\n[Bug](bug-resolution/README.md)\n',
    'bug-resolution/README.md': '# bug-resolution\n\n> Load this when you want the overview.\n\nSee BUG-P1-01.\n',
    'bug-resolution/phases/1-reproduce.md': RULES_MD,
  });
  const r = build({ src, out, ownerRulesText: 'R-SCOPE-01: Get the yes.\n' });
  assert.deepEqual(r.errors, []);
  assert.equal(r.pages, 3);
  assert.equal(r.rules, 2);
  for (const f of ['index.html', 'rules.html', 'bug-resolution/README.html', 'bug-resolution/phases/1-reproduce.html', 'assets/prd.css', 'assets/prd.js']) {
    assert.ok(fs.existsSync(path.join(out, f)), f);
  }
  const page = fs.readFileSync(path.join(out, 'bug-resolution/phases/1-reproduce.html'), 'utf8');
  assert.match(page, /href="\.\.\/\.\.\/assets\/prd\.css"/);
  assert.match(page, /<nav class="sidebar"/);
  assert.match(page, /title="Get the yes\."/);
  const rules = fs.readFileSync(path.join(out, 'rules.html'), 'utf8');
  assert.match(rules, /BUG-P1-02/);
  assert.match(rules, /bug-resolution\/phases\/1-reproduce\.html#BUG-P1-02/);
  assert.match(page, /Phase 1 of 1/);
  const readme = fs.readFileSync(path.join(out, 'bug-resolution/README.html'), 'utf8');
  assert.match(readme, /<div class="stats">[\s\S]*<b>2<\/b>\s*<span>rules<\/span>/);
});

test('build links references of any prefix that defines rules, and reports unknown ones of that prefix', T, () => {
  const src = tmp();
  const out = tmp();
  write(src, {
    'tt/phases/1-plan.md': '# Plan\n\n| ID | Rule | Why | Implemented in |\n|---|---|---|---|\n| TT-P1-01 | Plan first. | Cheaper. | SKILL step 1 |\n',
    'tt/cases.md': '# Cases\n\nSee TT-P1-01 and TT-P1-09.\n',
  });
  const r = build({ src, out, ownerRulesText: '' });
  assert.match(r.errors.join('\n'), /unknown rule reference TT-P1-09/);
  const page = fs.readFileSync(path.join(out, 'tt/cases.html'), 'utf8');
  assert.match(page, /<a class="rule-ref" href="phases\/1-plan\.html#TT-P1-01">TT-P1-01<\/a>/);
});

test('build reports duplicate IDs, incomplete rows, unknown references and broken links', T, () => {
  const src = tmp();
  write(src, {
    'INDEX.md': '# PRDs\n\n[gone](missing.md)\n',
    'a.md': RULES_MD,
    'b.md': '# B\n\n| ID | Rule | Why | Implemented in |\n|---|---|---|---|\n| BUG-P1-01 | Again. | Twice. | here |\n| BUG-P2-01 | No why. |  | here |\n\nSee BUG-P7-07.\n',
  });
  const r = build({ src, out: null, ownerRulesText: '' });
  const text = r.errors.join('\n');
  assert.match(text, /duplicate rule ID BUG-P1-01/);
  assert.match(text, /BUG-P2-01.*empty cell/);
  assert.match(text, /unknown rule reference BUG-P7-07/);
  assert.match(text, /broken link missing\.md/);
});

test('CLI --check exits 1 on errors and 0 on a clean tree, writing nothing', T, () => {
  const bad = tmp();
  write(bad, { 'INDEX.md': '# X\n\n[gone](nope.md)\n' });
  const r1 = spawnSync(process.execPath, [SCRIPT, '--src', bad, '--check'], { encoding: 'utf8', windowsHide: true });
  assert.equal(r1.status, 1, r1.stdout + r1.stderr);
  const good = tmp();
  write(good, { 'INDEX.md': '# X\n\nfine\n' });
  const out = path.join(tmp(), 'site');
  const r2 = spawnSync(process.execPath, [SCRIPT, '--src', good, '--out', out, '--check'], { encoding: 'utf8', windowsHide: true });
  assert.equal(r2.status, 0, r2.stdout + r2.stderr);
  assert.equal(fs.existsSync(out), false);
  const r3 = spawnSync(process.execPath, [SCRIPT, '--bogus'], { encoding: 'utf8', windowsHide: true });
  assert.equal(r3.status, 2);
});

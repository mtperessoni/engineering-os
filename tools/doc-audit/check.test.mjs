// Tests for tools/doc-audit/check.mjs (offline; every fixture is a temp folder removed after the run).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { audit, githubSlug, CHECKS, ADAPTER_GLOBS, RECORD_GLOBS } from './check.mjs';
import { toolTermsOrSkip, toolTermLines } from '../playbooks/tool-terms.mjs';

const T = { timeout: 30000 };
const SCRIPT = path.join(import.meta.dirname, 'check.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const fixture = (files) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-doc-audit-'));
  made.push(root);
  for (const [p, s] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true }); fs.writeFileSync(path.join(root, p), s); }
  return root;
};
const RULES = { 'rules/core.md': 'R-ABC-01: A rule.\nR-OUT-01: Nothing outward.\n' };
const of = (r, check) => r.findings.filter((f) => f.check === check);
const run = (root, inputs, opts = {}) => audit({ root, inputs, terms: false, ...opts });

const SKILL = (name, extra = '') => `---\nname: ${name}\ndescription: >-\n  Use when testing. Do not use when not testing.\nmetadata:\n  eos-kind: "playbook"\n  eos-version: "0.1.0"\n  eos-maturity: "draft"\n  eos-origin: "a test"\n  eos-owner: "owner"\n  eos-review-by: "2027-01-01"\n---\n\n# ${name}\n\n## S0 Scope\n\n0. Read \`shared/run-contract.md\` first.\n${extra}`;

test('the GitHub slug keeps hyphens and underscores, drops punctuation and maps each space to a hyphen', T, () => {
  assert.equal(githubSlug('v0 — enforced now'), 'v0--enforced-now');
  assert.equal(githubSlug('5. When projects differ — the variance model'), '5-when-projects-differ--the-variance-model');
  assert.equal(githubSlug('Parts — load when'), 'parts--load-when');
  assert.equal(githubSlug('A `code` heading_x!'), 'a-code-heading_x');
});

test('dead relative links and anchors are found; code, URLs and repeated headings are handled', T, () => {
  const root = fixture({ ...RULES,
    'docs/a.md': '# A\n\n## Two words\n\n## Two words\n\nSee [b](b.md), [gone](gone.md), [anchor](b.md#real-one), [bad](b.md#nope), [self](#two-words-1), [web](https://x.test/y.md).\n`[code](missing.md)`\n```\n[fenced](missing2.md)\n```\n',
    'docs/b.md': '# B\n\n## Real one\n<a id="custom"></a>\n[c](a.md#custom-missing) [d](#custom)\n',
  });
  const r = run(root, ['docs']);
  assert.deepEqual(of(r, 'link').map((f) => `${f.file}:${f.line}`), ['docs/a.md:7']);
  assert.match(of(r, 'link')[0].message, /gone\.md/);
  assert.deepEqual(of(r, 'anchor').map((f) => `${f.file}:${f.line}:${f.message.includes('nope') || f.message.includes('custom-missing')}`), ['docs/a.md:7:true', 'docs/b.md:5:true']);
});

test('cited Core paths and tool names must exist unless the line marks them planned or Vault', T, () => {
  const root = fixture({ ...RULES,
    'tools/real.mjs': '', 'tools/sub/helper.mjs': '',
    'docs/a.md': [
      '# A', '',
      'Run `tools/real.mjs` and `node "$EOS_CORE/tools/sub/helper.mjs"`.',
      'Run `tools/ghost.mjs`.',
      'The `tools/later.mjs` is planned for slice 1.3.',
      'Vault copy: `<Vault>/evals/x.md` and `docs/**` and `changes/NNN-<slug>/`.',
      'Call `helper.mjs` and `phantom.mjs`.',
      '```', 'node "$EOS_CORE/tools/fenced-ghost.mjs" --x', '```', '',
    ].join('\n'),
  });
  const r = run(root, ['docs']);
  assert.deepEqual(of(r, 'path').map((f) => `${f.line}:${f.message.match(/`([^`]+)`/)[1]}`), ['4:tools/ghost.mjs', '9:tools/fenced-ghost.mjs']);
  assert.deepEqual(of(r, 'tool').map((f) => `${f.line}:${f.message.match(/`([^`]+)`/)[1]}`), ['7:phantom.mjs']);
  const ex = fixture({ ...RULES, 'playbooks/p/references/example-sheet.md': '# E\n\nRead when.\n\nThe fictional repo has `docs/release.md` and `bake.sh`.\n' });
  const rx = run(ex, ['playbooks']);
  assert.equal(of(rx, 'path').length + of(rx, 'tool').length, 0, 'a filled example describes a fictional repository');
});

test('rule IDs must be defined in rules/', T, () => {
  const root = fixture({ ...RULES, 'docs/a.md': '# A\n\nSee [R-ABC-01] and R-XYZ-09.\n' });
  const r = run(root, ['docs']);
  assert.deepEqual(of(r, 'rule-id').map((f) => `${f.line}:${f.message.includes('R-XYZ-09')}`), ['3:true']);
});

test('absolute machine paths are errors in rules, playbooks and standards, warnings elsewhere; URLs pass', T, () => {
  const root = fixture({ ...RULES,
    'playbooks/p/references/x.md': '# X\n\nRead when testing. Open C:/Users/someone/file.md now.\n',
    'docs/standards/s.md': '# S\n\n> Load this when testing.\n\nSee /home/someone/x and https://example.test/a:/b.\n',
    'changes/001/note.md': '# N\n\nOutput at D:\\work\\out.txt.\n',
  });
  const r = run(root, ['playbooks', 'docs', 'changes']);
  assert.deepEqual(of(r, 'machine-path').map((f) => `${f.file}:${f.line}:${f.severity}`).sort(), ['changes/001/note.md:3:warn', 'docs/standards/s.md:5:error', 'playbooks/p/references/x.md:3:error']);
  for (const f of of(r, 'machine-path')) assert.doesNotMatch(f.message, /someone|work/, 'the path itself is never printed');
});

test('the language check flags a non-English paragraph but not quoted owner prompts', T, () => {
  const root = fixture({ ...RULES,
    'docs/a.md': '# A\n\n> Load this when testing.\n\nThe owner types "faça o diagnóstico, não precisa implementar" and the run starts.\n\nEste parágrafo não está em inglês e também precisa de tradução para o time.\n\nA plain English paragraph about the configuration of the system.\n',
  });
  const r = run(root, ['docs']);
  assert.deepEqual(of(r, 'language').map((f) => f.line), [7]);
});

test('the term check calls the hook script, keeps only files in scope and never prints a value', T, () => {
  const fake = (code, lines) => `process.stderr.write(${JSON.stringify(lines.join('\n') + '\n')}); process.exit(${code});\n`;
  const root = fixture({ ...RULES, 'docs/a.md': '# A\n\nx\ny\n', 'other/b.md': 'z\n',
    'tools/hooks/term-check.mjs': fake(1, ['term-check: docs/a.md:3: registered name of project p1', 'term-check: other/b.md:1: registered name of project p1', 'term-check: 2 hit(s). Move the text.']) });
  const r = audit({ root, inputs: ['docs'] });
  assert.deepEqual(of(r, 'term').map((f) => `${f.file}:${f.line}:${f.severity}`), ['docs/a.md:3:error']);
  assert.match(of(r, 'term')[0].message, /registered name/);
  assert.doesNotMatch(of(r, 'term')[0].message, /p1/, 'the project id is withheld too: it can be a client name');
  const closed = fixture({ ...RULES, 'docs/a.md': '# A\n', 'tools/hooks/term-check.mjs': fake(2, ['term-check: no term list']) });
  const r2 = audit({ root: closed, inputs: ['docs'] });
  assert.deepEqual(of(r2, 'term').map((f) => f.severity), ['warn']);
  assert.match(of(r2, 'term')[0].message, /failed closed/);
  const none = fixture({ ...RULES, 'docs/a.md': '# A\n' });
  assert.equal(audit({ root: none, inputs: ['docs'] }).summary.term, 'skipped: no tools/hooks/term-check.mjs');
});

test('playbook frontmatter: keys, name, description, kind and harness keys; SKILL.md line cap', T, () => {
  const bad = '---\nname: wrong\nallowed-tools: Bash\ndescription: "Does things."\nmetadata:\n  eos-version: "0.1.0"\n  eos-maturity: "experimental"\n---\n\n# x\n' + 'line\n'.repeat(500);
  const root = fixture({ ...RULES, 'playbooks/good/SKILL.md': SKILL('good'), 'playbooks/bad/SKILL.md': bad, 'playbooks/_shared/run-contract.md': '# C\n\nRead at S0.\n' });
  const r = run(root, ['playbooks']);
  const fm = of(r, 'frontmatter');
  assert.ok(fm.every((f) => f.file === 'playbooks/bad/SKILL.md'), JSON.stringify(fm));
  const msgs = fm.map((f) => f.message).join('\n');
  for (const want of [/name .*folder/, /harness key allowed-tools/, /Use when/, /Do not use when/]) assert.match(msgs, want);
  assert.doesNotMatch(msgs, /eos-/, 'plan 085 D12: a missing eos-* key is no finding');
  // Plan 076 slice 6 (GE-01): the description's wording is reported, never a commit-blocking error; structure stays an error.
  const sev = (re) => fm.filter((f) => re.test(f.message)).map((f) => f.severity);
  assert.deepEqual(sev(/"Use when"/), ['warn']);
  assert.deepEqual(sev(/"Do not use when"/), ['warn']);
  for (const re of [/name .*folder/, /harness key allowed-tools/]) assert.deepEqual(sev(re), ['error'], String(re));
  assert.deepEqual(of(r, 'skill-size').map((f) => `${f.file}:${f.severity}`), ['playbooks/bad/SKILL.md:warn']);
  assert.match(of(r, 'skill-size')[0].message, /over 500/);
});

test('a light skill may live under playbooks/; an unknown eos-kind only warns (plan 085 D12)', T, () => {
  const root = fixture({ ...RULES,
    'playbooks/lean/SKILL.md': SKILL('lean').replace('eos-kind: "playbook"', 'eos-kind: "skill"'),
    'playbooks/odd/SKILL.md': SKILL('odd').replace('eos-kind: "playbook"', 'eos-kind: "runbook"'),
    'playbooks/_shared/run-contract.md': '# C\n\nRead at S0.\n' });
  const fm = of(run(root, ['playbooks']), 'frontmatter');
  assert.deepEqual(fm.map((f) => f.file), ['playbooks/odd/SKILL.md'], JSON.stringify(fm));
  assert.match(fm[0].message, /eos-kind/);
  assert.equal(fm[0].severity, 'warn');
});

// Plan 085 D12: the spec requires name and description; the eos-* keys and the description's wording are not errors.
test('a skill with only name and description passes; a missing name or description is an error; the wording warns', T, () => {
  const lean = (name, desc, extra = '') => `---
name: ${name}
${desc ? `${desc}\n` : ''}${extra}---

# ${name}

## Know-how
- Read ${'`'}references/r.md${'`'} when you plan.
`;
  const root = fixture({ ...RULES,
    'playbooks/ok/SKILL.md': lean('ok', 'description: "Turns a defect into a fix. Use when the owner hands one over. Not for new behaviour (feature-development)."'),
    'playbooks/ok/references/r.md': '# R\n\nRead when you plan.\n',
    'playbooks/nodesc/SKILL.md': lean('nodesc', ''),
    'playbooks/late/SKILL.md': lean('late', 'description: "Does things for the owner."', 'metadata:\n  eos-kind: "playbook"\n  eos-main-tier: "huge"\n  eos-maturity: "beta"\n'),
    'playbooks/_shared/run-contract.md': '# C\n\nRead at S0.\n' });
  const fm = of(run(root, ['playbooks']), 'frontmatter');
  const by = (name) => fm.filter((f) => f.file === `playbooks/${name}/SKILL.md`).map((f) => `${f.severity}:${f.message}`);
  assert.deepEqual(by('ok'), [], 'no eos-* key, "Use when" mid-description and "Not for": nothing to report');
  assert.deepEqual(by('nodesc').filter((m) => m.startsWith('error')).map((m) => m.replace(/^error:/, '')), ['frontmatter has no description (the skill spec requires name and description)']);
  assert.deepEqual(by('late').map((m) => m.split(':')[0]), ['warn', 'warn', 'warn'], 'plan 094 S2: "beta" is not invocable, so no "Not for" warning');
  assert.match(by('late').join('\n'), /eos-maturity is not draft, experimental, validated or stable/);
  assert.match(by('late').join('\n'), /no "Use when"/);
  assert.doesNotMatch(by('late').join('\n'), /no "Not for"/);
  assert.match(by('late').join('\n'), /eos-main-tier is not deep, balanced or light/);
});

// Plan 005 slice 8: size budgets in tokens (bytes ÷ 4), as context-loading §1 sets them.
test('a SKILL.md body over its token budget warns even under 500 lines: 4,000 for a playbook core, 3,000 for a skill; frontmatter is not body', T, () => {
  const dense = (n) => `${'w'.repeat(396)}\n`.repeat(n); // 397 bytes, about 99 tokens per line
  const skill = (name, body) => `---\nname: ${name}\ndescription: >-\n  Use when testing. Do not use when not testing.\nmetadata:\n  eos-kind: "skill"\n---\n\n# ${name}\n\n${body}`;
  const root = fixture({ ...RULES,
    'playbooks/big/SKILL.md': SKILL('big', dense(42)),
    'playbooks/fit/SKILL.md': SKILL('fit', dense(36)),
    'skills/sbig/SKILL.md': skill('sbig', dense(32)),
    'skills/sfit/SKILL.md': skill('sfit', dense(28)),
    'skills/fmonly/SKILL.md': skill('fmonly', '').replace('Use when testing.', `Use when ${'testing '.repeat(120)}.`) + dense(28),
    'playbooks/_shared/run-contract.md': '# C\n\nRead at S0.\n',
  });
  const r = run(root, ['playbooks', 'skills']);
  const sz = of(r, 'skill-size');
  assert.deepEqual(sz.map((f) => `${f.file}:${f.severity}`).sort(), ['playbooks/big/SKILL.md:warn', 'skills/sbig/SKILL.md:warn']);
  assert.match(sz.find((f) => f.file === 'playbooks/big/SKILL.md').message, /tokens, over 4,000/);
  assert.match(sz.find((f) => f.file === 'skills/sbig/SKILL.md').message, /tokens, over 3,000/);
});

test('a docs/ file over 5,000 tokens warns even when it has few lines', T, () => {
  const root = fixture({ ...RULES,
    'docs/wide.md': '# W\n\n> Load this when testing.\n\n' + `${'w'.repeat(999)}\n`.repeat(21),
    'docs/ok.md': '# O\n\n> Load this when testing.\n\n' + `${'w'.repeat(999)}\n`.repeat(19),
  });
  const ds = of(run(root, ['docs']), 'doc-size');
  assert.deepEqual(ds.map((f) => f.file), ['docs/wide.md']);
  assert.match(ds[0].message, /tokens, over 5,000/);
});

test('bundle pointers: orphans, missing files, shared files and placeholder pointers', T, () => {
  const extra = 'Read `references/a.md` when you start. Fill `assets/sheet.md`. Read `references/missing.md` when stuck.\nBefore the first call, read `shared/host-<pr_host>.md`.\n';
  const root = fixture({ ...RULES,
    'playbooks/p/SKILL.md': SKILL('p', extra),
    'playbooks/p/references/a.md': '# A\n\nRead when you start.\n',
    'playbooks/p/references/orphan.md': '# O\n\nRead when never.\n',
    'playbooks/p/assets/sheet.md': '# Sheet {x}\n',
    'playbooks/_shared/run-contract.md': '# C\n\nRead at S0. Create from `shared/state.yaml`.\n',
    'playbooks/_shared/state.yaml': 'status: active\n',
    'playbooks/_shared/host-a.md': '# H\n\nRead before the first host call.\n',
    'playbooks/_shared/unused.md': '# U\n\nRead when nothing.\n',
    // Chromium's noise, written where it runs: no one's document, so no orphan.
    'playbooks/_shared/debug.log': '[1109/111645.336:ERROR:registration_protocol_win.cc(108)] CreateFile\n',
    'playbooks/p/references/debug.log': '[1109/111645.336:ERROR:registration_protocol_win.cc(108)] CreateFile\n',
  });
  const r = run(root, ['playbooks']);
  assert.deepEqual(of(r, 'pointer').map((f) => `${f.file}:${f.message.split(':')[0]}`).sort(), [
    'playbooks/_shared/unused.md:orphan', 'playbooks/p/SKILL.md:missing', 'playbooks/p/references/orphan.md:orphan',
  ]);
});

test('every reference opens with a read-when line and every SKILL pointer to a reference says when', T, () => {
  const extra = 'Read `references/a.md` when you start.\nThe facts are in `references/b.md`.\n';
  const root = fixture({ ...RULES,
    'playbooks/p/SKILL.md': SKILL('p', extra),
    'playbooks/p/references/a.md': '# A\n\nRead when you start.\n',
    'playbooks/p/references/b.md': '# B\n\nThese are facts.\n',
    'playbooks/_shared/run-contract.md': '# C\n\nThe contract.\n',
  });
  const r = run(root, ['playbooks']);
  assert.deepEqual(of(r, 'read-when').map((f) => `${f.file}:${f.line}`).sort(), ['playbooks/_shared/run-contract.md:1', 'playbooks/p/SKILL.md:20', 'playbooks/p/references/b.md:1']);
  // Plan 076 slice 6 (GE-01): a literal "Read when" line is wording, and the pointer that names a file already says when to
  // read it, so every read-when row warns; a pointer to a missing file and an orphan stay errors (the pointer check).
  assert.deepEqual(of(r, 'read-when').map((f) => `${f.file}:${f.severity}`).sort(), ['playbooks/_shared/run-contract.md:warn', 'playbooks/p/SKILL.md:warn', 'playbooks/p/references/b.md:warn']);
});

test('a pointer in a table row takes its "when" from a read column header or from the sentence that introduces the table', T, () => {
  const extra = [
    '| Phase | Gate | Read on entry |', '|---|---|---|', '| Start | none | `references/a.md` |', '',
    'Read each route\'s file once, and only if the route is printed:', '', '| Route | File |', '|---|---|', '| one | `references/a.md` |', '',
    '| Thing | Where |', '|---|---|', '| facts | `references/a.md` |', '',
  ].join('\n');
  const root = fixture({ ...RULES,
    'playbooks/p/SKILL.md': SKILL('p', extra),
    'playbooks/p/references/a.md': '# A\n\nRead when needed.\n',
    'playbooks/_shared/run-contract.md': '# C\n\nRead at S0.\n',
  });
  assert.deepEqual(of(run(root, ['playbooks']), 'read-when').map((f) => f.line), [31]);
});

test('a pointer inside a numbered or labelled step takes its "when" from the step', T, () => {
  const extra = '3. **Record** with the template in `references/a.md`.\n**S0.6 Comments.** The fields are in `references/a.md`.\nBackground lives in `references/a.md`.\n';
  const root = fixture({ ...RULES,
    'playbooks/p/SKILL.md': SKILL('p', extra),
    'playbooks/p/references/a.md': '# A\n\nRead when recording.\n',
    'playbooks/_shared/run-contract.md': '# C\n\nRead at S0.\n',
  });
  assert.deepEqual(of(run(root, ['playbooks']), 'read-when').map((f) => f.line), [21]);
});

test('an allowlist suppresses an answered false positive by check, file and message text, and counts it', T, () => {
  const root = fixture({ ...RULES,
    'docs/a.md': '# A\n\n> Load this when.\n\nFormats (`evals/evals.json`) and `tools/gone.mjs`.\nOn C:/x/y.\n',
    'allow.tsv': '# check\tfile\tmessage contains\npath\tdocs/a.md\tevals/evals.json\nmachine-path\tdocs/a.md\n',
  });
  const r = run(root, ['docs'], { allow: path.join(root, 'allow.tsv') });
  assert.deepEqual(of(r, 'path').map((f) => f.message.match(/`([^`]+)`/)[1]), ['tools/gone.mjs']);
  assert.equal(of(r, 'machine-path').length, 0);
  assert.equal(r.summary.allowed, 2);
});

test('one machine-path finding per line, however many paths it holds', T, () => {
  const root = fixture({ ...RULES, 'docs/a.md': '# A\n\n> Load this when.\n\nFrom C:/a/b to D:/c/d.\n' });
  assert.equal(of(run(root, ['docs']), 'machine-path').length, 1);
});

test('the S0 load is reported per playbook and warns above the cap', T, () => {
  const extra = '1. Read `references/a.md` before step 1.\n\n## P1 Work\n\n2. Read `references/b.md` when working.\n';
  const root = fixture({ ...RULES,
    'playbooks/p/SKILL.md': SKILL('p', extra),
    'playbooks/p/references/a.md': '# A\n\nRead before step 1.\n' + 'x\n'.repeat(10),
    'playbooks/p/references/b.md': '# B\n\nRead when working.\n' + 'x\n'.repeat(50),
    'playbooks/_shared/run-contract.md': '# C\n\nRead at S0.\n' + 'x\n'.repeat(20),
  });
  const tok = (s) => Math.ceil(Buffer.byteLength(s, 'utf8') / 4);
  const want = tok(SKILL('p', extra)) + tok('# C\n\nRead at S0.\n' + 'x\n'.repeat(20)) + tok('# A\n\nRead before step 1.\n' + 'x\n'.repeat(10));
  const r = run(root, ['playbooks']);
  const s0 = of(r, 's0-load');
  assert.equal(s0.length, 1);
  assert.equal(s0[0].severity, 'info');
  // Plan 086 S2: words first, the same bytes/4 token figure beside them as an estimate (the token sum stays pinned exactly).
  assert.match(s0[0].message, new RegExp(`S0 load [\\d,]+ words \\(estimate ${want.toLocaleString('en-US')} tokens, .*cap 6,000 tokens`));
  assert.equal(of(run(root, ['playbooks'], { s0Cap: 50 }), 's0-load')[0].severity, 'warn');
});

// Plan 086 S2: the meter reports the real start load. It does not need a `## S0` heading: the Know-how reads whose condition names
// a start count (by section where one is named), and the reads a tool or step triggers are a separate figure from a data file.
const wc = (s) => s.split(/\s+/).filter(Boolean).length;
const NOS0 = (name, extra = '') => SKILL(name, extra).replace('## S0 Scope', '## Goal').replace('0. Read `shared/run-contract.md` first.\n', '');
const CONTRACT = '# C\n\nRead at start.\n\n## 1. Scope\n\none two three four five\n\n## 2. Other\n\n' + 'filler '.repeat(40) + '\n';
const KNOW = '\n## Know-how\n\n- Read `references/start.md` when the run starts.\n- Read `shared/run-contract.md §1` when the run starts, and `references/late.md` when the owner answers.\n';
const startFixture = (extraFiles = {}) => fixture({ ...RULES,
  'playbooks/p/SKILL.md': NOS0('p', KNOW),
  'playbooks/p/references/start.md': '# S\n\nRead when the run starts.\n' + 'alpha beta gamma\n'.repeat(5),
  'playbooks/p/references/late.md': '# L\n\nRead when the owner answers.\n' + 'late words\n'.repeat(30),
  'playbooks/_shared/run-contract.md': CONTRACT,
  ...extraFiles });
const startWords = (r) => Number(/S0 load ([\d,]+) words/.exec(of(r, 's0-load')[0].message)[1].replace(/,/g, ''));

test('the S0 load counts a Know-how start read for a playbook with no S0 heading, by section, and not a later read', T, () => {
  const root = startFixture();
  const sk = NOS0('p', KNOW);
  assert.ok(!/^## S0\b/m.test(sk));
  const r = run(root, ['playbooks']);
  assert.equal(of(r, 's0-load').length, 1);
  const section = '## 1. Scope\n\none two three four five\n';
  const want = wc(sk) + wc('# S\n\nRead when the run starts.\n' + 'alpha beta gamma\n'.repeat(5)) + wc(section);
  assert.equal(startWords(r), want);
  assert.equal(of(r, 's0-load')[0].severity, 'info');
  assert.match(of(r, 's0-load')[0].message, /estimate/);
  assert.doesNotMatch(of(r, 's0-load')[0].message, /late\.md/);
});

test('the triggered reads are a separate figure from the data file and leave the start figure unchanged', T, () => {
  const base = startWords(run(startFixture(), ['playbooks']));
  const data = { p: [{ read: 'shared/run-contract.md', section: '2' }, { read: 'references/late.md' }] };
  const root = startFixture({ 'tools/playbooks/start-reads.json': JSON.stringify(data) });
  const r = run(root, ['playbooks']);
  assert.equal(startWords(r), base);
  const trig = wc('## 2. Other\n\n' + 'filler '.repeat(40) + '\n') + wc('# L\n\nRead when the owner answers.\n' + 'late words\n'.repeat(30));
  assert.match(of(r, 's0-load')[0].message, new RegExp(`triggered reads ${trig.toLocaleString('en-US')} words`));
  assert.doesNotMatch(of(run(startFixture(), ['playbooks']), 's0-load')[0].message, /triggered reads/);
});

test('every run-contract section a playbook or shared file cites is a heading of the core or of a declared part', T, () => {
  const extra = '1. Bindings per contract §2; the worktree per Contract §2a.\n2. Sheets per contract §7, §5 and §9; a gap per `shared/run-contract.md` §8.\n3. A check per contract §2c.\n\n```\ncontract §99 in a code block is not a citation\n```\n';
  const root = fixture({ ...RULES,
    'playbooks/p/SKILL.md': SKILL('p', extra),
    'playbooks/p/assets/sheet.md': '# S\n\nLabelled per run-contract §7 and contract §11.\n',
    'playbooks/_shared/run-contract.md': '# C\n\nRead at S0. §2a and §7 are in `shared/workspace.md` and `shared/sheets.md`; `shared/dod.md` §4 is not a contract section; §12 is.\n\n## 2. Bindings\n\n## 5. Gates\n\n## 9. References\n',
    'playbooks/_shared/workspace.md': '# W\n\nRead when a step makes a worktree.\nPart of the run contract: §2a, §2c. The core keeps §2.\n\n### 2a. Worktree\n\nSee §5.\n',
    'playbooks/_shared/sheets.md': '# S\n\nRead when writing a sheet.\nPart of the run contract: §7.\n\n## 7. Owner messages\n\n## 8. Not declared\n',
    'playbooks/_shared/dod.md': '# D\n\nRead at Finish. See `shared/workspace.md`.\n\n## 4. Report\n',
    'playbooks/_shared/dup.md': '# Dup\n\nRead when testing.\nPart of the run contract: §5.\n\n## 5. Gates again\n',
    'playbooks/_shared/state.yaml': 'plan: ~  # its copy (contract §13)\n',
  });
  const f = of(run(root, ['playbooks']), 'contract-ref').map((x) => `${x.file}:${x.line} ${x.message}`);
  assert.deepEqual(f.map((x) => x.replace(/ .*/, '')).sort(), [
    'playbooks/_shared/dup.md:4', 'playbooks/_shared/run-contract.md:3', 'playbooks/_shared/state.yaml:1', 'playbooks/_shared/workspace.md:4', 'playbooks/p/SKILL.md:20', 'playbooks/p/SKILL.md:21', 'playbooks/p/assets/sheet.md:3',
  ].sort());
  assert.ok(f.some((x) => /dup\.md:4 .*§5.*also a heading of run-contract\.md/.test(x)), 'a section lives in one file only');
  assert.ok(f.some((x) => /run-contract\.md:3 .*§12/.test(x)), 'a bare section inside the contract resolves too');
  assert.ok(f.some((x) => /workspace\.md:4 .*§2c.*declared/.test(x)), 'a declared section needs its heading');
  assert.ok(f.some((x) => /SKILL\.md:20 .*§8/.test(x)), 'a section held by an undeclared heading does not count');
  assert.ok(f.some((x) => /SKILL\.md:21 .*§2c/.test(x)));
  assert.ok(f.some((x) => /sheet\.md:3 .*§11/.test(x)));
});

test('duplicated sentences across files are reported unless one occurrence links the other', T, () => {
  const s = 'Every document answers one question and is its own canonical source of truth.';
  const root = fixture({ ...RULES,
    'docs/a.md': `# A\n\n> Load this when testing.\n\n${s}\n`,
    'docs/b.md': `# B\n\n> Load this when testing.\n\n${s}\n`,
    'docs/c.md': `# C\n\n> Load this when testing.\n\n${s} ([a](a.md))\n`,
  });
  const r = run(root, ['docs']);
  assert.deepEqual(of(r, 'dup-sentence').map((f) => `${f.file}:${f.line}`), ['docs/b.md:5']);
  assert.match(of(r, 'dup-sentence')[0].message, /docs\/a\.md:5/);
  const ex = fixture({ ...RULES, 'playbooks/p/assets/sheet.md': `# S\n\n${s}\n`, 'playbooks/p/references/example-sheet.md': `# E\n\n${s}\n` });
  assert.equal(of(run(ex, ['playbooks']), 'dup-sentence').length, 0, 'a filled example repeats its template by design');
});

test('ADR status lines and the decisions index agree', T, () => {
  const root = fixture({ ...RULES,
    'docs/decisions/INDEX.md': '# Decisions\n\n> Load the one ADR.\n\n| ADR | Decision |\n|---|---|\n| [ADR-0001](ADR-0001-a.md) | Canonical decisions of the rounds. |\n| [ADR-0002](ADR-0002-b.md) | Something. |\n',
    'docs/decisions/ADR-0001-a.md': '# ADR-0001\n\n> Load this when.\n\n**Status:** proposed · **Date:** 2026-01-01\n',
    'docs/decisions/ADR-0002-b.md': '# ADR-0002\n\n> Load this when.\n\nNo status here.\n',
    'docs/decisions/ADR-0003-c.md': '# ADR-0003\n\n> Load this when.\n\n**Status:** accepted · **Date:** 2026-01-01\n',
  });
  const r = run(root, ['docs']);
  assert.deepEqual(of(r, 'adr-status').map((f) => `${f.file}:${f.severity}`).sort(), [
    'docs/decisions/ADR-0002-b.md:error', 'docs/decisions/ADR-0003-c.md:error', 'docs/decisions/INDEX.md:warn',
  ]);
});

test('an "enforced now" section that names a tool Core does not have is stale', T, () => {
  const doc = '# S\n\n> Load this when testing.\n\n## v0 — enforced now\n\nChecked by `eos lint` and `tools/real.mjs`.\n\n## Later\n\nPlanned: `eos eval`.\n';
  const root = fixture({ ...RULES, 'tools/real.mjs': '', 'docs/standards/s.md': doc });
  const r = run(root, ['docs']);
  assert.deepEqual(of(r, 'stale-enforced').map((f) => `${f.line}:${f.message.includes('eos lint')}`), ['7:true']);
  fs.writeFileSync(path.join(root, 'tools', 'eos.mjs'), '');
  assert.equal(of(run(root, ['docs']), 'stale-enforced').length, 0);
});

test('docs carry a load line, stay under the size cap and are reachable from an index', T, () => {
  const root = fixture({ ...RULES,
    'docs/INDEX.md': '# Router\n\n> This is the only file you need to open first.\n\n[a](a.md)\n',
    'docs/a.md': '# A\n\n> Load this when testing.\n' + 'x\n'.repeat(310),
    'docs/b.md': '# B\n\nNo load line.\n',
  });
  const r = run(root, ['docs']);
  assert.deepEqual(of(r, 'load-line').map((f) => f.file), ['docs/b.md']);
  assert.deepEqual(of(r, 'doc-size').map((f) => f.file), ['docs/a.md']);
  assert.deepEqual(of(r, 'index-orphan').map((f) => f.file), ['docs/b.md']);
});

test('index: a stale or missing folder index is an error; indexes are exempt from orphan and duplicate checks', T, () => {
  const S = '<!-- index:start: generated by tools/index/build.mjs, do not edit -->';
  const E = '<!-- index:end -->';
  const head = '> Load this when you look for a file in this folder: one line per entry, folders first. Generated; search all INDEX.md files before walking down.';
  const root = fixture({ ...RULES,
    'docs/INDEX.md': `# Router\n\n> This is the only file you need to open first.\n\n[a](a.md) [g](g/INDEX.md)\n`,
    'docs/a.md': '# A\n\n> Load this when a.\n',
    'docs/b.md': '# B\n\n> Load this when b.\n',
    'docs/g/INDEX.md': `# g\n\n${head}\n\n${S}\n- [Old](old.md) — gone\n${E}\n`,
    'docs/g/c.md': '# C\n\n> Load this when c.\n',
    'docs/g/h/d.md': '# D\n\n> Load this when d.\n',
    'docs/plain/e.md': '# E\n\n> Load this when e.\n',
    'playbooks/_shared/INDEX.md': `# _shared\n\n${head}\n\n${S}\n${E}\n`,
    'docs/other/INDEX.md': `# other\n\n${head}\n\n${S}\n${E}\n`,
    'docs/other/f.md': '# F\n\n> Load this when f.\n',
  });
  const r = run(root, ['docs', 'playbooks']);
  const idx = of(r, 'index').map((f) => `${f.file} ${f.message.split(';')[0]}`).sort();
  assert.deepEqual(idx, [
    'docs/INDEX.md curated index does not link other/, plain/, b.md',
    'docs/g/INDEX.md stale',
    'docs/g/h/INDEX.md missing',
    'docs/other/INDEX.md stale',
    'docs/plain/INDEX.md missing',
  ]);
  assert.ok(of(r, 'index').every((f) => f.severity === 'error'));
  assert.deepEqual(of(r, 'index-orphan').filter((f) => f.file.endsWith('INDEX.md')), []);
  assert.deepEqual(of(r, 'dup-sentence').filter((f) => f.file.endsWith('INDEX.md')), []);
  assert.deepEqual(of(r, 'pointer').filter((f) => f.file.endsWith('INDEX.md')), []);
});

test('the default scope is rules, docs without the archive, playbooks and README.md', T, () => {
  const root = fixture({ ...RULES, 'README.md': '# R\n', 'docs/a.md': '# A\n\n> Load this when.\n', 'docs/archive/old.md': '# Old\n\n[x](gone.md)\n', 'changes/001/n.md': '[x](gone.md)\n', 'playbooks/_shared/run-contract.md': '# C\n\nRead at S0.\n' });
  const r = run(root, undefined);
  assert.equal(r.summary.files, 4, 'README.md, rules/core.md, docs/a.md and the shared contract');
  assert.equal(of(r, 'link').length, 0);
});

test('the CLI writes JSONL findings plus a summary line, exits 1 on an error, and lists its checks', T, () => {
  const root = fixture({ ...RULES, 'docs/a.md': '# A\n\n> Load this when.\n\n[x](gone.md)\n' });
  const out = path.join(root, 'out.jsonl');
  const r = spawnSync(process.execPath, [SCRIPT, '--root', root, '--no-terms', '--out', out, 'docs'], { encoding: 'utf8' });
  assert.equal(r.status, 1, r.stderr);
  const lines = fs.readFileSync(out, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const last = lines.pop();
  assert.ok(last.summary, 'the last line is the summary');
  assert.equal(last.summary.bySeverity.error, 1);
  for (const f of lines) assert.deepEqual(Object.keys(f), ['check', 'file', 'line', 'severity', 'message']);
  assert.match(r.stdout, /1 error/);
  const ok = fixture({ ...RULES, 'docs/a.md': '# A\n\n> Load this when.\n' });
  const r2 = spawnSync(process.execPath, [SCRIPT, '--root', ok, '--no-terms', 'docs'], { encoding: 'utf8' });
  assert.equal(r2.status, 0, r2.stderr);
  assert.ok(JSON.parse(r2.stdout.trim().split('\n').pop()).summary);
  const list = spawnSync(process.execPath, [SCRIPT, '--list-checks'], { encoding: 'utf8' });
  assert.equal(list.status, 0);
  for (const c of CHECKS) assert.match(list.stdout, new RegExp(`^${c.id}\\b`, 'm'));
  const bad = spawnSync(process.execPath, [SCRIPT, '--root', ok, 'nope'], { encoding: 'utf8' });
  assert.equal(bad.status, 2);
});

// Plan 005 slice 2: the mechanical items of the skill best-practice checklist (LC-02, LC-24..LC-27) and the hook mode.
const SKD = (name, desc, body = '') => SKILL(name).replace('Use when testing. Do not use when not testing.', desc).replace('eos-maturity: "draft"', 'eos-maturity: "experimental"') + body;
const LONG = (head) => `${head}${'A line of reference text.\n'.repeat(120)}`;

test('skill descriptions: over 1,024 characters or holding a tag is an error; over 300 characters or first or second person warns', T, () => {
  const root = fixture({ ...RULES,
    'playbooks/long/SKILL.md': SKD('long', `Use when ${'testing long text '.repeat(70)}. Do not use when not.`),
    'playbooks/tag/SKILL.md': SKD('tag', 'Use when a <ticket URL> arrives. Do not use when not.'),
    'playbooks/person/SKILL.md': SKD('person', 'Use when you can test, and I can help. Do not use when not.'),
    'playbooks/quoted/SKILL.md': SKD('quoted', 'Use when the owner says "can you check" or "you can stop". Do not use when not.'),
    'playbooks/mid/SKILL.md': SKD('mid', `Use when ${'testing mid text '.repeat(22)}. Do not use when not.`),
    'playbooks/good/SKILL.md': SKILL('good'),
  });
  const d = of(run(root, ['playbooks']), 'description');
  const at = (name) => d.filter((f) => f.file === `playbooks/${name}/SKILL.md`);
  assert.deepEqual(at('long').map((f) => f.severity), ['error']);
  assert.match(at('long')[0].message, /1,024/);
  assert.deepEqual(at('tag').map((f) => f.severity), ['error']);
  assert.match(at('tag')[0].message, /tag/);
  assert.deepEqual(at('person').map((f) => f.severity), ['warn']);
  assert.match(at('person')[0].message, /third person/);
  assert.deepEqual(at('quoted'), []);
  assert.deepEqual(at('mid').map((f) => f.severity), ['warn']);
  assert.match(at('mid')[0].message, /300/);
  assert.deepEqual(at('good'), []);
});

test('a reference, shared, docs/ or rules/ file over 100 lines needs a table of contents in its first 25 lines', T, () => {
  const root = fixture({ ...RULES,
    'playbooks/p/SKILL.md': SKILL('p', '1. Read `references/long.md` when long.\n2. Read `references/toc.md` when toc.\n3. Read `references/short.md` when short.\n'),
    'playbooks/p/references/long.md': LONG('# Long\n\nRead when long.\n\n'),
    'playbooks/p/references/toc.md': LONG('# Toc\n\nRead when toc.\n\n## Contents\n\n- [One](#one)\n\n'),
    'playbooks/p/references/short.md': '# Short\n\nRead when short.\n',
    'playbooks/_shared/run-contract.md': LONG('# Contract\n\nRead at S0.\n\n'),
    'docs/long.md': LONG('# Doc\n\n> Load this when.\n\n'),
    'docs/tocdoc.md': LONG('# Doc\n\n> Load this when.\n\n## Contents\n\n- [One](#one)\n\n'),
    'docs/archive/old.md': LONG('# Old\n\n'),
    'rules/long.md': LONG('# Rules\n\n'),
  });
  assert.deepEqual(of(run(root, ['playbooks', 'docs', 'rules']), 'ref-contents').map((f) => `${f.file}:${f.severity}`).sort(),
    ['docs/long.md:warn', 'playbooks/_shared/run-contract.md:warn', 'playbooks/p/references/long.md:warn', 'rules/long.md:warn']);
});

test('backslash paths in a skill bundle warn; regex escapes and files outside bundles do not', T, () => {
  const root = fixture({ ...RULES,
    'playbooks/p/SKILL.md': SKILL('p', String.raw`Run ${'`'}$EOS_CORE\tools\x.mjs${'`'} now.` + '\n' + String.raw`Open ${'`'}scripts\helper.py${'`'} next.` + '\n' + String.raw`Match ${'`'}\d+${'`'} and ${'`'}[^\s]${'`'} and ${'`'}a\.b${'`'}.` + '\n'),
    'docs/a.md': '# A\n\n> Load this when.\n\n' + String.raw`Open ${'`'}scripts\helper.py${'`'}.` + '\n',
  });
  const ps = of(run(root, ['playbooks', 'docs']), 'path-sep');
  const text = fs.readFileSync(path.join(root, 'playbooks/p/SKILL.md'), 'utf8').split('\n');
  const at = (needle) => text.findIndex((l) => l.includes(needle)) + 1;
  assert.deepEqual(ps.map((f) => `${f.file}:${f.line}:${f.severity}`), [`playbooks/p/SKILL.md:${at('x.mjs')}:warn`, `playbooks/p/SKILL.md:${at('helper.py')}:warn`]);
});

test('path-sep skips Markdown escapes and drive paths, which machine-path already reports', T, () => {
  const root = fixture({ ...RULES,
    'playbooks/p/SKILL.md': SKILL('p', String.raw`Name it foo\_bar\_baz.` + '\n' + String.raw`See ${'`'}D:\work\x.txt${'`'}.` + '\n'),
  });
  const r = run(root, ['playbooks']);
  assert.deepEqual(of(r, 'path-sep'), []);
  assert.equal(of(r, 'machine-path').length, 1);
});

test('date-bound instructions warn, except in metadata, code, examples and an Old patterns section', T, () => {
  const root = fixture({ ...RULES,
    'playbooks/p/SKILL.md': SKILL('p', 'Before August 2025 use the old API.\nAfter 2026-01-01 use v2.\nRead at most 2048 tokens before 2048 tokens, and stop after 1000 lines.\n```\nuntil 2024 in code\n```\n\n## Old patterns\n\nUntil 2024 the v1 API was used.\n\n### Old patterns\n\nUntil 2022 nothing.\n\n### Detail\n\nUntil 2023 the v0 API was used.\n\n## Current\n\nAfter 2027 use v3.\n'),
    'playbooks/p/references/example-sheet.md': '# Example\n\nRead when writing a sheet.\n\nBefore 2026-01-01 nothing ran.\n',
  });
  const db = of(run(root, ['playbooks']), 'date-bound');
  const text = fs.readFileSync(path.join(root, 'playbooks/p/SKILL.md'), 'utf8').split('\n');
  const at = (needle) => text.findIndex((l) => l.includes(needle)) + 1;
  assert.deepEqual(db.map((f) => `${f.file}:${f.line}`), ['Before August 2025', 'After 2026-01-01', 'After 2027'].map((n) => `playbooks/p/SKILL.md:${at(n)}`));
});

test('--staged checks only the staged Markdown files, never evals/fixtures, and passes when none is staged', T, () => {
  const root = fixture({ ...RULES,
    'docs/bad.md': '# Bad\n\n> Load this when.\n\n[x](gone.md)\n',
    'docs/good.md': '# Good\n\n> Load this when.\n',
    'evals/fixtures/x/doc.md': '# Planted\n\n[x](gone.md)\n',
    'notes.txt': 'not markdown\n',
  });
  const git = (...a) => { const r = spawnSync('git', a, { cwd: root, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); };
  const cli = () => spawnSync(process.execPath, [SCRIPT, '--root', root, '--no-terms', '--staged'], { cwd: root, encoding: 'utf8', timeout: 20000 });
  git('init', '-q');
  git('add', 'notes.txt');
  const none = cli();
  assert.equal(none.status, 0, none.stderr);
  assert.match(none.stdout, /no staged Markdown/);
  git('add', 'docs/good.md', 'evals/fixtures/x/doc.md');
  assert.equal(cli().status, 0);
  git('add', 'docs/bad.md');
  const bad = cli();
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /docs\/bad\.md/);
  assert.doesNotMatch(bad.stdout, /evals\/fixtures/);
});

test('--staged keeps to the default scope, reads whole playbook bundles for context and reports only the staged files', T, () => {
  const root = fixture({ ...RULES,
    'changes/001-x/plan.md': '# Plan\n\nSee `tools/gone.mjs` and [x](gone.md).\n',
    'playbooks/p/SKILL.md': SKILL('p', '1. Read `references/r.md` when needed.\n'),
    'playbooks/p/references/r.md': '# R\n\nRead when needed.\n\n' + String.raw`Open ${'`'}scripts\helper.py${'`'}.` + '\n',
    'playbooks/_shared/run-contract.md': '# C\n\nRead at S0.\n',
    'playbooks/q/SKILL.md': SKILL('q').replace('Use when testing.', 'Use when a <ticket URL> arrives.'),
    'docs/gone-later.md': '# G\n\n> Load this when.\n',
  });
  const git = (...a) => { const r = spawnSync('git', a, { cwd: root, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); };
  const cli = () => spawnSync(process.execPath, [SCRIPT, '--root', root, '--no-terms', '--staged'], { cwd: root, encoding: 'utf8', timeout: 20000 });
  const found = (r) => r.stdout.trim().split('\n').map((l) => JSON.parse(l)).filter((o) => !o.summary);
  git('init', '-q');
  git('add', 'changes/001-x/plan.md');
  assert.match(cli().stdout, /no staged Markdown/);
  git('add', 'playbooks/_shared/run-contract.md', 'playbooks/p/references/r.md');
  const r = cli();
  assert.equal(r.status, 0, r.stdout);
  assert.deepEqual(found(r).filter((f) => f.severity !== 'info').map((f) => `${f.check}:${f.file}`), ['path-sep:playbooks/p/references/r.md']);
  git('add', 'playbooks/q/SKILL.md');
  const q = cli();
  assert.equal(q.status, 1);
  assert.ok(found(q).some((f) => f.check === 'description' && f.file === 'playbooks/q/SKILL.md'));
  git('add', 'docs/gone-later.md');
  fs.rmSync(path.join(root, 'docs/gone-later.md'));
  git('rm', '-q', '--cached', 'playbooks/q/SKILL.md');
  const del = cli();
  assert.equal(del.status, 0, del.stderr + del.stdout);
});

test('--staged reports bundle-level breaks: a SKILL.md that drops a pointer, and a deleted reference still pointed to', T, () => {
  const root = fixture({ ...RULES,
    'playbooks/p/SKILL.md': SKILL('p', '1. Read `references/r.md` when needed.\n'),
    'playbooks/p/references/r.md': '# R\n\nRead when needed.\n',
    'playbooks/_shared/run-contract.md': '# C\n\nRead at S0.\n',
  });
  const git = (...a) => { const r = spawnSync('git', a, { cwd: root, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); };
  const cli = () => spawnSync(process.execPath, [SCRIPT, '--root', root, '--no-terms', '--staged'], { cwd: root, encoding: 'utf8', timeout: 20000 });
  git('init', '-q'); git('config', 'user.email', 't@t'); git('config', 'user.name', 't');
  git('add', '.'); git('commit', '-q', '--no-verify', '-m', 'base');
  fs.writeFileSync(path.join(root, 'playbooks/p/SKILL.md'), SKILL('p'));
  git('add', 'playbooks/p/SKILL.md');
  const dropped = cli();
  assert.equal(dropped.status, 1, dropped.stdout);
  assert.match(dropped.stdout, /playbooks\/p\/references\/r\.md/);
  git('restore', '--staged', '--worktree', 'playbooks/p/SKILL.md');
  git('rm', '-q', 'playbooks/p/references/r.md');
  const deleted = cli();
  assert.equal(deleted.status, 1, deleted.stdout);
  assert.match(deleted.stdout, /playbooks\/p\/SKILL\.md/);
  const summary = JSON.parse(deleted.stdout.trim().split('\n').pop()).summary;
  assert.equal(summary.allowed, 0);
});

// plan 075 slice 10b: a second machine-local list of tool and vendor terms, with allowed adapter paths; findings only.
test('the tool-term check reads a machine-local list, skips the allowed adapter paths, reports info findings with the value withheld and fails nothing', T, () => {
  const root = fixture({ ...RULES,
    'docs/a.md': '# A\n\nUse the Zorblax runner here.\nNothing else.\n',
    'docs/adapters/host-x.md': '# Host\n\nThe zorblax adapter lives here.\n',
    'tool-terms.txt': '# machine-local: one term per line; allow<TAB>path-glob for adapters\nzorblax\nallow\tdocs/adapters/*\n' });
  const list = path.join(root, 'tool-terms.txt');
  const r = audit({ root, inputs: ['docs'], terms: false, toolTerms: list });
  assert.deepEqual(of(r, 'tool-term').map((f) => `${f.file}:${f.line}:${f.severity}`), ['docs/a.md:3:info']);
  assert.doesNotMatch(of(r, 'tool-term')[0].message, /zorblax/i, 'the value is withheld');
  assert.equal(r.summary.bySeverity.error, 0, 'findings only: nothing fails');
  assert.match(r.summary.toolTerms, /1 term/);
  assert.equal(audit({ root, inputs: ['docs'], terms: false, toolTerms: path.join(root, 'none.txt') }).summary.toolTerms, 'skipped: no machine-local tool-term list');
  assert.equal(of(audit({ root, inputs: ['docs'], terms: false, toolTerms: false }), 'tool-term').length, 0);
  const out = spawnSync(process.execPath, [SCRIPT, '--root', root, '--no-terms', '--tool-terms', list, 'docs'], { encoding: 'utf8' });
  assert.equal(out.status, 0, 'a tool-term finding never fails the exit');
  assert.match(out.stdout, /"check":"tool-term"/);
});

// plan 075 slice 10b, O12: the adapter kind of the variance model. The paths where a Core file may name the external system it
// implements are a built-in list of globs (no vendor names), read by the same check beside the machine-local list's allow rows.
test('the tool-term check allows the built-in adapter paths without any allow row and reports the same word elsewhere at info level', T, () => {
  const root = fixture({ ...RULES,
    'docs/guide.md': '# Guide\n\nThe zorblax runner is described here.\n',
    'playbooks/_shared/host-zorblax.md': '# Host\n\nThe zorblax adapter lives here.\n',
    'playbooks/_shared/browser-testing.md': '# Browser\n\nThe zorblax browser.\n',
    'playbooks/e2e-kit/assets/kit-template/README.md': '# Kit\n\nThe zorblax kit.\n',
    'playbooks/product-ticket/references/tracker-zorblax.md': '# Tracker\n\nThe zorblax tracker.\n',
    'playbooks/feature-development/SKILL.md': '# Skill\n\nThe zorblax runner.\n',
    'docs/decisions/ADR-1.md': '# ADR\n\nWe chose zorblax.\n',
    'docs/research/r.md': '# R\n\nzorblax compared.\n',
    'docs/guides/x/README.md': '# Guide\n\nzorblax guide row.\n',
    'docs/standards/s.md': '# Standard\n\nUse zorblax.\n',
    'docs/architecture/a.md': '# Arch\n\nzorblax inside.\n',
    'rules/index.md': '# Index\n\nzorblax permission rules of this machine.\n',
    'agents/eos-x.md': '# Agent\n\nzorblax in an agent.\n',
    'tools/lib/x.mjs': '// zorblax in a tool\n',
    'tools/lib/x.test.mjs': '// zorblax in a test\n',
    'tools/cockpit/y.mjs': '// zorblax in the cockpit\n',
    'tools/alerts/scan.mjs': '// zorblax in the process scanner, a recogniser\n',
    'tools/run-state/browser-use.mjs': '// zorblax in the call reader, a recogniser\n',
    'tools/lib/fixtures/rows.txt': 'zorblax\trow\n',
    'tools/lib/fixtures/rows.json': '{"a":"zorblax"}\n',
    'tools/cockpit/fixtures/rows.json': '{"a":"zorblax"}\n',
    'docs/data.txt': 'zorblax\n',
    'tool-terms.txt': 'zorblax\n' });
  const r = audit({ root, inputs: ['docs', 'playbooks'], terms: false, toolTerms: path.join(root, 'tool-terms.txt') });
  assert.deepEqual(of(r, 'tool-term').map((f) => `${f.file}:${f.line}:${f.severity}`).sort(),
    ['agents/eos-x.md:3:info', 'docs/architecture/a.md:3:info', 'docs/guide.md:3:info', 'docs/guides/x/README.md:3:info', 'docs/standards/s.md:3:info', 'playbooks/feature-development/SKILL.md:3:info', 'tools/alerts/scan.mjs:1:info', 'tools/lib/fixtures/rows.json:1:info', 'tools/lib/fixtures/rows.txt:1:info', 'tools/lib/x.mjs:1:info', 'tools/lib/x.test.mjs:1:info', 'tools/run-state/browser-use.mjs:1:info'],
    'adapters, dated records and machine records are allowed; rule text, standards, current guides, agents, tools, recognisers and tests are reported');
  for (const p of ['docs/standards/x.md', 'docs/standards/a/b.md', 'docs/architecture/x.md', 'docs/architecture/a/b.md', 'rules/core.md', 'rules/delivery.md', 'docs/guides/x/README.md', 'docs/designs/x/README.md', 'docs/brief/x.md', 'README.md', 'tools/alerts/scan.mjs', 'tools/run-state/browser-use.mjs', 'tools/run-state/verify.test.mjs', 'tools/diet/plan.test.mjs']) {
    assert.ok(![...ADAPTER_GLOBS, ...RECORD_GLOBS].some((g) => new RegExp(`^${g.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`).test(p)), `${p} is in neither list`);
  }
  assert.ok(of(r, 'tool-term').every((f) => f.severity === 'info'), 'findings only, at info level');
});

// Plan 075c: an adapter glob names a real file or folder of the tree (no dead glob), and a dated-record glob never reaches rule text.
test('every adapter and record glob matches a tracked file, and no record glob reaches rule text or the standards', T, () => {
  const ls = spawnSync('git', ['ls-files'], { cwd: path.join(import.meta.dirname, '..', '..'), encoding: 'utf8' });
  assert.equal(ls.status, 0);
  const tracked = ls.stdout.split('\n').filter(Boolean);
  const re = (g) => new RegExp(`^${g.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
  for (const g of [...ADAPTER_GLOBS, ...RECORD_GLOBS]) assert.ok(tracked.some((f) => re(g).test(f)) || ls.stdout === '', `a glob matches a tracked file: ${g}`);
  for (const g of RECORD_GLOBS) assert.ok(!tracked.some((f) => re(g).test(f) && /^(docs\/standards\/|rules\/(?!index\.md$))/.test(f)), `a record glob reaches no rule text or standard: ${g}`);
});

// Review H2: the list must be path-shaped, and, where a machine-local term list exists, hold none of its words.
test('the adapter and record globs are path-shaped and hold no word of the machine-local term list', T, (t) => {
  for (const list of [ADAPTER_GLOBS, RECORD_GLOBS]) {
    assert.ok(Array.isArray(list) && list.length > 0);
    assert.ok(list.every((g) => /^[A-Za-z0-9_.*\/-]+$/.test(g)), 'path-shaped: no space, quote or sentence');
  }
  const terms = toolTermsOrSkip(t);
  if (!terms) return;
  for (const g of [...ADAPTER_GLOBS, ...RECORD_GLOBS]) assert.deepEqual(toolTermLines(terms, 'x/y.md', g), [], `a glob names no vendor of the machine's list: ${g}`);
});

// Plan 094 S2: a playbook below invocable maturity ships disabled, so its description never reaches the model; the
// trigger-wording warnings (no "Not for", over 300 characters, first or second person) apply only once it is model-invoked.
test('description wording warnings skip a draft playbook and still hold for an invocable one', T, () => {
  const desc = `Use when you can test ${'and test again '.repeat(22)}.`;
  const root = fixture({ ...RULES,
    'playbooks/drafted/SKILL.md': SKILL('drafted').replace('Use when testing. Do not use when not testing.', desc),
    'playbooks/promoted/SKILL.md': SKILL('promoted').replace('Use when testing. Do not use when not testing.', desc).replace('eos-maturity: "draft"', 'eos-maturity: "validated"'),
    'playbooks/_shared/run-contract.md': '# C\n\nRead at S0.\n' });
  const r = run(root, ['playbooks']);
  const wording = (name) => r.findings.filter((f) => f.file === `playbooks/${name}/SKILL.md` && /Not for|300|third person/.test(f.message)).map((f) => f.message);
  assert.deepEqual(wording('drafted'), []);
  const promoted = wording('promoted').join('\n');
  for (const re of [/Not for/, /300/, /third person/]) assert.match(promoted, re);
  const tagged = fixture({ ...RULES, 'playbooks/tagged/SKILL.md': SKILL('tagged').replace('Use when testing.', 'Use when a <ticket URL> arrives.'), 'playbooks/_shared/run-contract.md': '# C\n\nRead at S0.\n' });
  assert.deepEqual(of(run(tagged, ['playbooks']), 'description').map((f) => f.severity), ['error'], 'spec errors still hold for a draft');
});

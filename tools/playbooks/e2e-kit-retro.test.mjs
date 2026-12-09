// Tests for plan 068 D13: every run that proves through a bound e2e kit ends with a Kit retro that adds to the kit
// what the run lacked (docs, catalog lines, page objects, adapter sections, a regression spec), behind the kit's
// gates, so each run leaves the next one faster. Offline: reads the playbook and rule files only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const T = { timeout: 20000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const read = (...p) => fs.readFileSync(path.join(CORE, ...p), 'utf8');
const retro = () => read('playbooks', 'e2e-kit', 'references', 'retro.md');

test('the shared Finish runs the Kit retro before it stops the processes, only when a bound kit ran a spec', T, () => {
  const d = read('playbooks', '_shared', 'dod.md');
  const order = d.split('## 1. Order')[1].split('## 2.')[0];
  assert.match(order, /\*\*Kit retro\*\*/);
  assert.ok(order.indexOf('**Kit retro**') < order.indexOf('**Stop**'), 'the retro needs the stack the run started');
  assert.match(order, /`e2e_kit`/);
  assert.match(order, /e2e-kit\/references\/retro\.md/);
  assert.match(order, /continued by its ID/, 'the agent that wrote the specs holds what it read and missed');
  assert.match(order, /Skip it otherwise/);
  // Review 1/5: an exit also reaches Finish; a stopped or over-budget run spends nothing more on the kit.
  assert.match(order, /owner stopped the run or an `X-BUDGET` exit fired/);
});

test('feature-development, whose Finish is its own, runs the same retro first', T, () => {
  const f = read('playbooks', 'feature-development', 'SKILL.md').split('## Finish')[1];
  assert.ok(f.indexOf('Kit retro') >= 0 && f.indexOf('Kit retro') < f.indexOf('Stop every process'));
  assert.match(f, /e2e-kit\/references\/retro\.md/, 'the procedure directly: this skill loads no shared contract file');
});

test('the retro reads only the run\'s own records and adds what was missing, in proportion', T, () => {
  const r = retro();
  assert.match(r, /^Read when:/m);
  for (const p of [/specs\/tickets\/<KEY>\//, /CAPABILITY_NOT_ADAPTED|notAdapted/, /raw locator/, /app's source/, /red that was not the assertion/]) assert.match(r, p, String(p));
  assert.match(r, /Nothing to add/, 'a run that lacked nothing costs one line');
  assert.match(r, /10 minutes/, 'time-boxed; the rest goes to the harvest');
});

test('additive changes apply behind the gates; a change to existing code goes to the owner', T, () => {
  const r = retro();
  assert.match(r, /\*\*Additive\*\*/);
  assert.match(r, /nothing that worked before works differently/);
  assert.match(r, /a `notAdapted` stub replaced by the section the run proved/);
  assert.match(r, /changes a line of code that exists[^\n]*owner/);
  assert.match(r, /npm run check/);
  // The proof found that `--grep @smoke` with an area path runs only the smoke: the gate selects by tags.
  // Plan 074: the path filters keep committed ticket specs out; the tags still select the areas.
  assert.match(r, /npm run run -- specs\/smoke\.spec\.ts specs\/regression --grep "@smoke\|@<area>"/);
  assert.match(r, /specs\/regression\/<area>\//);
  assert.match(r, /only when it proves what no spec of its area proves/, 'no duplicate regression specs');
  // Review 1/5: a spec of an unmerged change would be red on every other tree.
  assert.match(r, /the code it proves is already what the map's target serves/);
  assert.match(r, /not merged yet[^\n]*stays in `specs\/tickets\/<KEY>\/`/);
});

test('the retro works in a clone and fast-forwards the kit, logged, without disturbing another session', T, () => {
  const r = retro();
  assert.match(r, /git clone/);
  // Review 1/5: a delete through the junction would empty the kit's install for every session.
  const clean = r.split('**Clean up.**')[1];
  assert.ok(clean.indexOf('rmdir <clone>\\node_modules') >= 0, 'the link is unlinked on its own');
  assert.ok(clean.indexOf('rmdir <clone>\\node_modules') < clean.indexOf('remove the clone'), 'before the clone goes');
  assert.match(read('playbooks', 'e2e-kit', 'references', 'architecture.md'), /Kit retro's disposable clone/);
  assert.match(r, /--ff-only/);
  assert.match(r, /harvest-log\.md/);
  assert.match(r, /\[R-OPS-01\]/);
});

test('a tracked suite, an evaluation and a gap in Core each take their own path', T, () => {
  const r = retro();
  assert.match(r, /tracked suite[^\n]*only the catalog/);
  assert.match(r, /evaluation override[^\n]*kit-retro\.md/i);
  assert.match(r, /--candidate/);
  assert.match(r, /\[R-PROJ-01\]/);
});

test('ac-verify and the kit leave what a run added for the Kit retro, not for a later harvest', T, () => {
  const s2 = read('playbooks', '_shared', 'ac-verify.md').split('## 2.')[1].split('## 3.')[0];
  assert.match(s2, /for the Kit retro at Finish/);
  assert.doesNotMatch(s2, /for the next harvest/);
  const s = read('playbooks', 'e2e-kit', 'SKILL.md');
  assert.match(s, /references\/retro\.md/);
  assert.match(s, /Kit retro/);
  assert.match(read('playbooks', 'e2e-kit', 'assets', 'kit-template', 'README.md'), /Kit retro/);
  // Review 1/5: the kit's own docs, which a run reads while it proves, say the same.
  const docs = path.join(CORE, 'playbooks', 'e2e-kit', 'assets', 'kit-template', 'docs');
  const stale = fs.readdirSync(docs, { recursive: true }).filter((f) => f.endsWith('.md'))
    .filter((f) => /next harvest (adds|moves)|for the next harvest/.test(fs.readFileSync(path.join(docs, f), 'utf8')));
  assert.deepEqual(stale, []);
});

test('R-LEARN-01 and G-LEARN carry a gap in Core\'s kit as the run note\'s candidate', T, () => {
  // Plan 076: R-LEARN-01's flags and when to use them live in knowledge-lifecycle §2.
  const rule = read('docs', 'architecture', 'knowledge-lifecycle.md').split('\n').find((l) => l.startsWith('**The run note**'));
  assert.match(rule, /the Kit retro found a gap in Core's kit/);
  const g = read('playbooks', '_shared', 'dod.md').split('\n').find((l) => l.startsWith('`G-LEARN ·'));
  assert.match(g, /the Kit retro found a gap in Core's kit/);
});

test('review 2026-11-27: the retro fits every playbook that reaches it, and its commit has its own exception', T, () => {
  const r = retro();
  assert.match(r, /`<run>\/work\/kit-retro\.md`/, 'the run root holds only core and role files (layout.mjs)');
  assert.match(r, /`<run>\/work\/specs\/` and `<run>\/evidence\/repro\/`/, 'a run that deleted its specs from a tree before Finish');
  assert.match(r, /The target is a local stack only/);
  assert.match(r, /deployed environment applies only docs, catalog lines and its own `specs\/tickets\/<KEY>\/` \(gated by `npm run check`\)/);
  // Plan 074 slice 2: a run's ticket specs reach the kit's git so later runs reuse them, and the fast-forward is not blocked.
  assert.match(r, /the run's specs in `specs\/tickets\/<KEY>\/`, committed whatever the target/);
  assert.match(r, /The committed copies are those in `<run>\/work\/specs\/`/);
  assert.match(r, /The path filter keeps committed ticket specs out of the gate/);
  assert.match(r, /A file that differs blocks the fast-forward: report it, never move or delete it/);
  assert.match(r, /move the files back from `<run>\/work\/kit-untracked\/` and keep the clone/);
  // Plan 076: R-SCOPE-01's standing yeses are listed in rules/index.md; the retro's agent is dod.md §1's.
  assert.match(read('rules', 'index.md').split('\n').find((l) => l.startsWith('- **R-SCOPE-01, standing yeses.**')), /Kit retro[^\n]*without a further yes, never to a client repository/);
  assert.match(read('playbooks', '_shared', 'dod.md'), /the agent that wrote the specs, continued by its ID/);
  assert.match(read('playbooks', 'ticket-tester', 'SKILL.md'), /Kit retro's commit to a Vault kit at Finish is the exception/);
  assert.match(read('playbooks', 'bug-resolution', 'SKILL.md'), /Kit retro's commit to a Vault kit at Finish is the exception/);
  assert.match(read('playbooks', 'bug-resolution', 'references', 'phases', 'finish.md'), /the final message with the PR first, then the Kit retro[^\n]*then stop processes/);
  const f = read('playbooks', 'feature-development', 'SKILL.md').split('## Finish')[1];
  assert.match(f, /starts it once from the run's tree/, 'the e2e subagent stopped its servers before it returned');
  assert.match(f, /Skip the retro when the owner stopped the run or an `X-BUDGET` exit fired/);
});

test('the template ships the log the retro and the harvest append to, and keeps installs and output out of the kit git', T, () => {
  const T2 = path.join(CORE, 'playbooks', 'e2e-kit', 'assets', 'kit-template');
  const log = fs.readFileSync(path.join(T2, 'harvest-log.md'), 'utf8');
  assert.match(log, /^# Harvest log/m);
  assert.match(log, /retro/);
  const ignore = fs.readFileSync(path.join(T2, '.gitignore'), 'utf8').split(/\r?\n/);
  for (const p of ['node_modules/', '.env', 'test-results/', 'playwright-report/']) assert.ok(ignore.includes(p), p);
});

// Plan 074 review 3: a re-test versions any changed file of the ticket folder, and ticket runs go by file.
test('a changed ticket-folder file is versioned as .r<N>, and ticket runs name their files', T, () => {
  const r = retro();
  assert.match(r, /writes the changed version beside it as `<name>\.r<N>\.<ext>`/);
  assert.match(r, /Runs of a ticket folder name their spec files, never the folder/);
  const w = read('playbooks', 'e2e-kit', 'assets', 'kit-template', 'docs', 'writing-a-spec.md');
  assert.doesNotMatch(w, /npm run run -- specs\/tickets\/<KEY> /);
});

// Plan 075 slice 9: the kit keeps what runs build.
test('a run that closes partial or parks at its ship sheet still runs the spec-commit and catalog parts, with no stack', T, () => {
  const r = retro();
  assert.match(r, /\*\*A run that closes `partial` or parks at its ship sheet\*\* also runs the spec-commit and catalog parts[^\n]*with no stack/);
  assert.match(r, /a change that needs the code gate waits for a retro with a stack, as a harvest item/);
  assert.match(r, /a helper a spec imports from another ticket folder, and a ticket folder still untracked in the kit, each read from what `npm run check` prints and each a harvest item/);
  assert.doesNotMatch(r, /Why: on 2026-12-08/);
  assert.match(r, /Evaluation override\*\* \(`shared\/resume\.md` §5\)/);
  assert.match(read('playbooks', 'bug-resolution', 'references', 'phases', 'finish.md'), /also on a `partial` close or a ship-sheet park/);
});

test('the kit template check prints cross-ticket imports, fixed-time waits and an untracked ticket folder, and exits 0', T, () => {
  const kit = fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-kit-harvest-'));
  try {
    const git = (...a) => spawnSync('git', ['-C', kit, ...a], { encoding: 'utf8', windowsHide: true });
    fs.mkdirSync(path.join(kit, 'scripts'));
    for (const k of ['A-1', 'B-2']) fs.mkdirSync(path.join(kit, 'specs', 'tickets', k), { recursive: true });
    fs.copyFileSync(path.join(CORE, 'playbooks', 'e2e-kit', 'assets', 'kit-template', 'scripts', 'check-kit.mjs'), path.join(kit, 'scripts', 'check-kit.mjs'));
    fs.writeFileSync(path.join(kit, 'catalog.md'), '# Catalog\n');
    fs.writeFileSync(path.join(kit, 'specs', 'tickets', 'B-2', 'helper.ts'), "export const wait = () => new Promise((r) => setTimeout(r, 2000));\n");
    fs.writeFileSync(path.join(kit, 'specs', 'tickets', 'A-1', 'a.spec.ts'), "import { wait } from '../B-2/helper';\nawait wait();\n");
    git('init', '-q');
    git('add', 'scripts', 'catalog.md', 'specs/tickets/B-2');
    const r = spawnSync(process.execPath, [path.join(kit, 'scripts', 'check-kit.mjs')], { encoding: 'utf8', windowsHide: true });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /harvest: specs.tickets.A-1.a\.spec\.ts:1: imports another ticket folder \(B-2\)/);
    assert.match(r.stdout, /harvest: specs.tickets.B-2.helper\.ts:1: fixed-time wait/);
    assert.match(r.stdout, /harvest: specs\/tickets\/A-1: ticket folder not tracked/);
    assert.doesNotMatch(r.stdout, /B-2: ticket folder not tracked/);
  } finally {
    fs.rmSync(kit, { recursive: true, force: true });
  }
});

// Plan 075 slice 10b: the kit's guides name a component library, an API protocol and one product's domain word only generically.
test('the kit guides name no component library, API protocol or one product\'s domain word', T, () => {
  const refs = path.join(CORE, 'playbooks', 'e2e-kit', 'references');
  const text = (f) => fs.readFileSync(path.join(refs, f), 'utf8');
  assert.match(text('ui-traps.md'), /a component library that renders an offscreen copy for screen readers/);
  assert.doesNotMatch(text('ui-traps.md'), /Ant Design|rc-select|property's or tenant's|Field kit eval, 2026-12-02/);
  assert.doesNotMatch(text('harvest.md'), /property or tenant|tenant, property/);
  for (const f of ['api-kit.md', 'architecture.md']) assert.doesNotMatch(text(f), /GraphQL error|GraphQL client|GraphQL call|BFF/, f);
  assert.match(text('api-kit.md'), /for example a query-language API or a REST service/);
  assert.match(read('playbooks', 'e2e-kit', 'SKILL.md'), /\(for example a query-language API or a REST service\) gets/);
});

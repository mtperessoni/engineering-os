// Plan 079 slice 2b: the kit finds what it remembers from the change, one file per area. `areas/<tag>.md` holds routes,
// code paths, identities, capabilities, page objects, regression specs, recipes, product map, data and traps, each fact with
// its proof line; `catalog.md` is generated from them; `brief` reads them (with test titles, ages and leads); `brief
// --from-diff` maps a change to areas; `brief -- all` reports; `migrate-catalog` splits an old single-table catalog.
// Offline: temp dirs and fake git repositories made here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const T = { timeout: 60000 };
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const DIR = path.join(ROOT, 'playbooks', 'e2e-kit');
const TEMPLATE = path.join(DIR, 'assets', 'kit-template');
const node = (args, opts = {}) => spawnSync(process.execPath, args, { encoding: 'utf8', windowsHide: true, ...opts });
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const rm = (d) => fs.rmSync(d, { recursive: true, force: true });
const put = (kit, rel, text) => {
  fs.mkdirSync(path.dirname(path.join(kit, rel)), { recursive: true });
  fs.writeFileSync(path.join(kit, rel), text);
};
const NOW = '2026-12-10';

function areaKit() {
  const kit = tmp('e2e-kit-areas-');
  for (const f of ['brief.mjs', 'areas-lib.mjs', 'catalog.mjs', 'check-kit.mjs', 'migrate-catalog.mjs']) put(kit, `scripts/${f}`, fs.readFileSync(path.join(TEMPLATE, 'scripts', f), 'utf8'));
  put(kit, 'identities.ts', "export const IDENTITIES = [\n  { name: 'agent', role: 'Support agent.', userEnv: 'A', passEnv: 'B' },\n];\n");
  put(kit, 'pages/jobs.ts', 'export class JobsPage {}\n');
  put(kit, 'specs/regression/jobs/drawer.spec.ts', "test.describe('drawer', () => {\n  test('opens from the list', async () => {});\n  test.only(\"closes with escape\", async () => {});\n  test.skip(`shows the status`, async () => {});\n});\n");
  put(kit, 'docs/recipes/close-job.md', '# Close a job\n\nGoal: close a job from the drawer.\n');
  put(
    kit,
    'areas/jobs.md',
    [
      '# Area: jobs',
      '',
      '## Routes',
      '- `/jobs` the housekeeping list',
      '  proved: 2026-12-01 harvest by specs/regression/jobs/drawer.spec.ts',
      '',
      '## Code paths',
      '- src/jobs/**',
      '  observed: 2026-12-01 run-1',
      '- apps/web/*/job-list.tsx',
      '  observed: 2026-12-01 run-1',
      '',
      '## Capabilities',
      '- navigate: `user.nav.open("jobs")`',
      '  proved: 2026-12-01 harvest by specs/regression/jobs/drawer.spec.ts',
      '',
      '## Identities',
      '- `agent`',
      '  observed: 2026-12-01 run-1',
      '',
      '## Page objects',
      '- `pages/jobs.ts` JobsPage',
      '  proved: 2026-12-01 harvest by specs/regression/jobs/drawer.spec.ts',
      '',
      '## Regression specs',
      '- specs/regression/jobs/drawer.spec.ts the drawer',
      '  proved: 2026-12-01 harvest by specs/regression/jobs/drawer.spec.ts',
      '',
      '## Recipes',
      '- `docs/recipes/close-job.md`',
      '  proved: 2026-12-01 harvest by specs/regression/jobs/drawer.spec.ts',
      '',
      '## Product map',
      '- `area-jobs.md`',
      '  observed: 2026-12-01 run-1',
      '',
      '## Data',
      '- inspections by origin: query the lookup by origin, never a pinned id',
      '  proved: 2026-12-08 run by a command',
      '',
      '## Traps',
      '- fresh trap: scope the select to the dialog',
      '  proved: 2026-12-08 run by specs/regression/jobs/drawer.spec.ts',
      '- observed trap: the toast hides the button',
      '  observed: 2026-12-08 run-2',
      '- old trap: the drawer animates for a second',
      '  proved: 2026-06-01 harvest by specs/regression/jobs/drawer.spec.ts',
      '- trap with a dead spec: see `specs/regression/jobs/gone.spec.ts`',
      '  proved: 2026-12-08 run by specs/regression/jobs/gone.spec.ts',
      '',
      '## Retired',
      '',
    ].join('\n'),
  );
  put(kit, 'areas/billing.md', '# Area: billing\n\n## Routes\n- `/billing`\n  proved: 2026-12-09 run by a command\n\n## Code paths\n- src/billing/**\n  observed: 2026-12-09 run-3\n\n## Traps\n- billing trap\n  observed: 2026-12-09 run-3\n');
  put(kit, 'areas/all.md', '# Area: all\n\n## Data\n- every area: the seeded tenant exists\n  proved: 2026-12-09 run by a command\n\n## Traps\n- shared trap: dialogs are portals\n  proved: 2026-12-09 run by a command\n');
  return kit;
}
const run = (kit, script, ...args) => node([path.join(kit, 'scripts', script), ...args]);
const brief = (kit, ...args) => run(kit, 'brief.mjs', '--today', NOW, ...args);

test('catalog.md is generated from the area files, and npm run check fails when it is stale', T, () => {
  const kit = areaKit();
  try {
    assert.equal(run(kit, 'catalog.mjs', '--check').status, 1, 'no catalog yet: stale');
    assert.equal(run(kit, 'catalog.mjs').status, 0);
    const cat = fs.readFileSync(path.join(kit, 'catalog.md'), 'utf8');
    assert.match(cat, /^<!-- Generated by `npm run catalog`/);
    assert.match(cat, /- `jobs` \(areas\/jobs\.md\): \/jobs; 1 regression spec\(s\);/, 'one line per area');
    assert.match(cat, /- `billing` \(areas\/billing\.md\)/);
    assert.match(cat, /## Shared by every area \(areas\/all\.md\)[\s\S]*shared trap: dialogs are portals/, 'the shared sections are kept');
    assert.doesNotMatch(cat, /fresh trap/, 'a per-area fact is not repeated in the catalog');
    assert.equal(run(kit, 'catalog.mjs', '--check').status, 0);
    const check = run(kit, 'check-kit.mjs');
    assert.doesNotMatch(check.stderr, /stale/, check.stderr);
    fs.appendFileSync(path.join(kit, 'areas', 'billing.md'), '- another trap\n  observed: 2026-12-09 run-3\n');
    // The appended fact is in "## Traps" of billing, which is the last section: a stale catalog (the fact count changed).
    const stale = run(kit, 'check-kit.mjs');
    assert.equal(stale.status, 1);
    assert.match(stale.stderr, /catalog\.md is stale: run `npm run catalog`/);
    assert.equal(run(kit, 'catalog.mjs').status, 0);
    assert.doesNotMatch(run(kit, 'check-kit.mjs').stderr, /stale/);
  } finally {
    rm(kit);
  }
});

test('check-kit fails an area file that names a spec, page object or recipe the kit lacks', T, () => {
  const kit = areaKit();
  try {
    run(kit, 'catalog.mjs');
    fs.appendFileSync(path.join(kit, 'areas', 'jobs.md'), '');
    fs.writeFileSync(path.join(kit, 'areas', 'jobs.md'), fs.readFileSync(path.join(kit, 'areas', 'jobs.md'), 'utf8').replace('- specs/regression/jobs/drawer.spec.ts the drawer', '- specs/regression/jobs/missing.spec.ts the drawer'));
    run(kit, 'catalog.mjs');
    const r = run(kit, 'check-kit.mjs');
    assert.equal(r.status, 1);
    assert.match(r.stderr, /areas\/jobs\.md: specs\/regression\/jobs\/missing\.spec\.ts \(no such path\)/);
  } finally {
    rm(kit);
  }
});

test('brief reads the area file: test titles, capabilities, ages, and a fact that is only observed, old or citing a missing spec is a lead', T, () => {
  const kit = areaKit();
  try {
    put(kit, 'stack.config.json', JSON.stringify({ processes: [{ name: 'bff' }, { name: 'web' }] }));
    const r = brief(kit, 'jobs');
    assert.equal(r.status, 0, r.stderr);
    const out = r.stdout;
    assert.ok(out.length <= 3000);
    // What it printed before: routes, identities with roles, page objects, specs, product map, recipes by goal, data, traps.
    assert.match(out, /Routes: `\/jobs` the housekeeping list \[proved 9d\]/);
    assert.match(out, /Identities: agent\n {2}agent: Support agent\./);
    assert.match(out, /Page objects: `pages\/jobs\.ts` JobsPage/);
    assert.match(out, /Product map: `area-jobs\.md`/);
    assert.match(out, /docs\/recipes\/close-job\.md: close a job from the drawer\./);
    assert.match(out, /inspections by origin: query the lookup by origin, never a pinned id \[proved 2d\]/);
    assert.match(out, /every area: the seeded tenant exists/, 'what holds for every area is printed with the area');
    assert.match(out, /shared trap: dialogs are portals/);
    // New: each spec's test titles, parsed from the file; the area's capabilities with the stack; each fact's age.
    assert.match(out, /specs\/regression\/jobs\/drawer\.spec\.ts[^\n]*\n {4}tests: opens from the list; closes with escape; shows the status/);
    assert.match(out, /Capabilities:\n {2}navigate: `user\.nav\.open\("jobs"\)` \[proved 9d\]\n {2}stack: npm run stack -- up\|down\|status \(bff, web\)/);
    // Leads.
    assert.match(out, /fresh trap: scope the select to the dialog \[proved 2d\]/);
    assert.match(out, /observed trap: the toast hides the button \[lead: observed only\]/);
    assert.match(out, /old trap: the drawer animates for a second \[lead: 192d old, window 90d\]/);
    assert.match(out, /trap with a dead spec[^\n]*\[lead: missing spec specs\/regression\/jobs\/gone\.spec\.ts\]/);
    // The freshness window is configurable.
    const wide = brief(kit, 'jobs', '--fresh-days', '400');
    assert.doesNotMatch(wide.stdout, /old trap[^\n]*lead/);
    assert.match(node([path.join(kit, 'scripts', 'brief.mjs'), 'jobs', '--today', NOW], { env: { ...process.env, E2E_FRESH_DAYS: '5' } }).stdout, /\[lead: observed only; 9d old, window 5d\]|9d old, window 5d/);
  } finally {
    rm(kit);
  }
});

test('brief stays within 3000 characters by whole lines, however many facts the area holds', T, () => {
  const kit = areaKit();
  try {
    const many = Array.from({ length: 80 }, (_, i) => `- trap ${i}: ${'a long explanation of a widget that cost a run time '.repeat(3)}end ${i}.\n  proved: 2026-12-09 run by a command\n`).join('');
    fs.appendFileSync(path.join(kit, 'areas', 'billing.md'), many);
    const r = brief(kit, 'billing');
    assert.equal(r.status, 0, r.stderr);
    assert.ok(r.stdout.length <= 3000, `${r.stdout.length}`);
    assert.match(r.stdout, /\(\d+ line\(s\) cut; more in areas\/billing\.md and areas\/all\.md\)/);
    for (const l of r.stdout.split('\n').filter((x) => /trap \d+:/.test(x))) assert.match(l, /end \d+\. \[proved 1d\]$/, 'no line is cut');
  } finally {
    rm(kit);
  }
});

test('an area\'s own traps come before the shared facts, and one long line does not hide the lines after it', T, () => {
  const kit = areaKit();
  try {
    const shared = Array.from({ length: 6 }, (_, i) => `- shared data ${i} ${'x'.repeat(600)}\n  proved: 2026-12-09 run by a command\n`).join('');
    put(kit, 'areas/all.md', `# Area: all\n\n## Data\n${shared}\n## Traps\n- shared trap: dialogs are portals\n  proved: 2026-12-09 run by a command\n`);
    fs.appendFileSync(path.join(kit, 'areas', 'billing.md'), `\n## Traps\n- huge trap ${'y'.repeat(2900)}\n  proved: 2026-12-09 run by a command\n- own trap: the total loads late\n  proved: 2026-12-09 run by a command\n`);
    const out = brief(kit, 'billing').stdout;
    assert.ok(out.length <= 3000, `${out.length}`);
    assert.match(out, /own trap: the total loads late/);
    assert.ok(out.indexOf('own trap') < out.indexOf('shared trap'), 'the area first, then what every area shares');
    assert.match(out, /line\(s\) cut; more in areas\/billing\.md and areas\/all\.md\)/);
  } finally {
    rm(kit);
  }
});

test('a folder whose name ends in .md is not read as an area', T, async () => {
  const kit = areaKit();
  try {
    put(kit, 'areas/x.md/y.md', '# Area: x.md/y\n');
    const { areaTags } = await import(pathToFileURL(path.join(TEMPLATE, 'scripts', 'areas-lib.mjs')).href);
    assert.ok(!areaTags(kit).includes('x') && areaTags(kit).includes('x.md/y'));
  } finally {
    rm(kit);
  }
});

test('two runs that add facts to one area file merge without a conflict, in a nested area too', T, () => {
  const kit = areaKit();
  try {
    put(kit, '.gitattributes', fs.readFileSync(path.join(TEMPLATE, '.gitattributes'), 'utf8'));
    spawnSync('git', ['-C', kit, 'init', '-q'], { windowsHide: true });
    const r = spawnSync('git', ['-C', kit, 'check-attr', 'merge', 'areas/all.md', 'areas/jobs/board.md'], { encoding: 'utf8', windowsHide: true });
    assert.deepEqual(r.stdout.trim().split(/\r?\n/), ['areas/all.md: merge: union', 'areas/jobs/board.md: merge: union']);
  } finally {
    rm(kit);
  }
});

function appRepo() {
  const repo = tmp('e2e-kit-app-');
  const git = (...a) => spawnSync('git', ['-C', repo, ...a], { encoding: 'utf8', windowsHide: true });
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 't');
  git('config', 'user.email', 't@example.com');
  put(repo, 'src/jobs/list.ts', '1');
  put(repo, 'src/billing/x.ts', '1');
  put(repo, 'README.md', '1');
  git('add', '.');
  git('commit', '-q', '-m', 'base');
  for (const f of ['src/jobs/list.ts', 'src/jobs/deep/more.ts', 'apps/web/main/job-list.tsx', 'docs/new.md']) put(repo, f, '2');
  git('add', '.');
  git('commit', '-q', '-m', 'change');
  return repo;
}

test('brief --from-diff maps the changed files to areas by their globs, prints those briefs, and lists the unmapped paths', T, () => {
  const kit = areaKit();
  const repo = appRepo();
  try {
    const r = brief(kit, '--from-diff', 'HEAD~1', '--repo', repo);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /changed files: 4; areas touched: jobs/);
    assert.match(r.stdout, /# jobs/);
    assert.doesNotMatch(r.stdout, /# billing/, 'an untouched area is not printed');
    assert.match(r.stdout, /unmapped: docs\/new\.md/);
    assert.doesNotMatch(r.stdout, /unmapped: src\/jobs/);
    assert.doesNotMatch(r.stdout, /unmapped: apps\/web\/main\/job-list\.tsx/, '`*` matches one folder');
    // `**` crosses folders and the cwd is the app repo when --repo is not given.
    const cwd = node([path.join(kit, 'scripts', 'brief.mjs'), '--today', NOW, '--from-diff', 'HEAD~1'], { cwd: repo });
    assert.match(cwd.stdout, /areas touched: jobs/);
    assert.equal(brief(kit, '--from-diff', 'no-such-ref', '--repo', repo).status, 1);
  } finally {
    rm(kit);
    rm(repo);
  }
});

test('brief -- all reports per area its size, its lead facts and the traps whose spec or page object is gone', T, () => {
  const kit = areaKit();
  try {
    const r = brief(kit, 'all');
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /\d+ \/ 3000 chars {2}jobs {2}cut 0 line\(s\) {2}lead 7 {2}dangling 1/);
    assert.match(r.stdout, /lead: Traps: observed trap: the toast hides the button \[observed only\]/);
    assert.match(r.stdout, /dangling trap: trap with a dead spec[^\n]*-> specs\/regression\/jobs\/gone\.spec\.ts \(no such file\)/);
    assert.match(r.stdout, /billing {2}cut 0 line\(s\)/);
    assert.match(r.stdout, /every brief is within 3000 characters/);
  } finally {
    rm(kit);
  }
});

// ---- the migration --------------------------------------------------------------------------------------------------

const LEGACY = [
  '# Kit catalog: demo',
  '',
  '## Areas',
  '',
  '| Area tag | Screens and routes | Identities | Helper recipes | Product map | Regression specs | Page objects | Proved |',
  '|---|---|---|---|---|---|---|---|',
  '| `jobs` | `/jobs` | `agent` | none | `area-jobs.md` | `specs/regression/jobs/drawer.spec.ts` | `JobsPage` | 2026-12-02 build |',
  '| `billing` | `/billing` | `agent` | none | none | none | none | |',
  '',
  '## Test data',
  '',
  '| Area | Where | What exists | What is missing | Helper that makes it | Proved |',
  '|---|---|---|---|---|---|',
  '| `jobs` | site A | open jobs | closed ones | `createJob` | 2026-12-03 run-9 |',
  '| `all` | site A | the tenant | nothing | none | 2026-12-03 |',
  '',
  '## Locator traps',
  '',
  '- `@jobs` the drawer closes on escape (spec drawer.spec.ts, 2026-12-04 run-11)',
  '- `@jobs` `@billing` the confirm button is in a portal; `@all` is not meant here 2026-12-05 harvest',
  '- `@all` dialogs are portals',
  '- {a widget or screen that cost a past run time}',
].join('\n');

function legacyKit(catalog = LEGACY) {
  const kit = tmp('e2e-kit-legacy-');
  for (const f of ['areas-lib.mjs', 'migrate-catalog.mjs']) put(kit, `scripts/${f}`, fs.readFileSync(path.join(TEMPLATE, 'scripts', f), 'utf8'));
  put(kit, 'catalog.md', catalog);
  return kit;
}

test('migrate-catalog moves every row and trap line unchanged into its area file, adds observed lines, references a two-area trap and verifies', T, () => {
  const kit = legacyKit();
  try {
    const r = run(kit, 'migrate-catalog.mjs', '--today', NOW);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /7 line\(s\) moved into 3 file\(s\): jobs, billing, all/);
    const f = (t) => fs.readFileSync(path.join(kit, 'areas', `${t}.md`), 'utf8');
    const jobs = f('jobs');
    // Rows and trap lines are moved byte for byte, each with the observed line the migration adds.
    assert.ok(jobs.includes('| `jobs` | `/jobs` | `agent` | none | `area-jobs.md` | `specs/regression/jobs/drawer.spec.ts` | `JobsPage` | 2026-12-02 build |\n  observed: 2026-12-02 build\n'));
    assert.ok(jobs.includes('| `jobs` | site A | open jobs | closed ones | `createJob` | 2026-12-03 run-9 |\n  observed: 2026-12-03 run-9\n'));
    assert.ok(jobs.includes('- `@jobs` the drawer closes on escape (spec drawer.spec.ts, 2026-12-04 run-11)\n  observed: 2026-12-04 run-11\n'));
    assert.match(jobs, /## Regression specs\n\n- specs\/regression\/jobs\/drawer\.spec\.ts\n {2}observed: 2026-12-02 build/, 'the row\'s specs are listed where tools read them');
    // A trap tagged with two areas lives in the first one only; the other gets a reference, not a copy.
    assert.ok(jobs.includes('- `@jobs` `@billing` the confirm button is in a portal; `@all` is not meant here 2026-12-05 harvest\n  observed: 2026-12-05 harvest\n'));
    const billing = f('billing');
    assert.ok(!billing.includes('is not meant here'), 'not copied');
    const excerpt = 'the confirm button is in a portal; `@all` is not meant here 2026-12-05 harvest'.slice(0, 40);
    assert.ok(billing.includes(`- see areas/jobs.md, trap "${excerpt}"\n  observed: 2026-12-10 migration`));
    assert.match(billing, /\| `billing` \| `\/billing` .*none \| \|\n {2}observed: 2026-12-10 migration/, 'a line with no date is observed on the migration day');
    const all = f('all');
    assert.ok(all.includes('| `all` | site A | the tenant | nothing | none | 2026-12-03 |\n  observed: 2026-12-03 unknown\n'));
    assert.ok(all.includes('- `@all` dialogs are portals\n'));
    assert.ok(!(jobs + billing + all).includes('{a widget'), 'a template placeholder is not a fact');
    const cat = fs.readFileSync(path.join(kit, 'catalog.md'), 'utf8');
    assert.match(cat, /^<!-- Generated/);
    assert.match(cat, /dialogs are portals/);
    // It never overwrites an area file.
    const again = run(kit, 'migrate-catalog.mjs');
    assert.equal(again.status, 1);
  } finally {
    rm(kit);
  }
});

// The first field kit's tags have a slash (`jobs/board`, 2026-12-24): its upgrade stopped at "not a usable area tag".
test('an area tag may have a slash: migrate, brief (by its last segment too), catalog and learn use areas/<group>/<area>.md', T, () => {
  const kit = legacyKit(LEGACY.replaceAll('`jobs`', '`work/jobs`').replaceAll('`@jobs`', '`@work/jobs`'));
  try {
    for (const f of ['brief.mjs', 'catalog.mjs', 'learn.mjs']) put(kit, `scripts/${f}`, fs.readFileSync(path.join(TEMPLATE, 'scripts', f), 'utf8'));
    put(kit, 'areas/work/jobs-archive.md', '# Area: work/jobs-archive\n');
    const r = run(kit, 'migrate-catalog.mjs', '--today', NOW);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(fs.readFileSync(path.join(kit, 'areas', 'work', 'jobs.md'), 'utf8').startsWith('# Area: work/jobs\n'));
    assert.match(fs.readFileSync(path.join(kit, 'catalog.md'), 'utf8'), /- `work\/jobs` \(areas\/work\/jobs\.md\)/);
    const b = run(kit, 'brief.mjs', 'jobs', '--today', NOW);
    assert.equal(b.status, 0, b.stdout + b.stderr);
    assert.match(b.stdout, /^# work\/jobs$/m, 'the last segment names the area, not every tag that contains it');
    for (const a of [['init', '-q'], ['config', 'user.email', 'a@example.org'], ['config', 'user.name', 'a'], ['add', '-A'], ['commit', '-q', '-m', 'x']]) spawnSync('git', ['-C', kit, ...a], { windowsHide: true });
    const l = run(kit, 'learn.mjs', '--area', 'work/jobs', '--fact', 'a fact', '--proof', 'observed: 2026-12-10 run-1');
    assert.equal(l.status, 0, l.stderr);
    assert.match(fs.readFileSync(path.join(kit, 'areas', 'work', 'jobs.md'), 'utf8'), /- a fact\n {2}observed: 2026-12-10 run-1/);
    assert.equal(run(kit, 'learn.mjs', '--area', '../work/jobs', '--fact', 'x', '--proof', 'observed: 2026-12-10 r').status, 1, 'a tag never leaves areas/');
  } finally {
    rm(kit);
  }
});

test('migrate-catalog exits non-zero and writes nothing when a line cannot land in exactly one file', T, () => {
  const kit = legacyKit(LEGACY.replace('| `billing` | `/billing`', '|  | `/billing`'));
  try {
    const r = run(kit, 'migrate-catalog.mjs', '--today', NOW);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /no area tag, so they cannot be placed; nothing was written/);
    assert.ok(!fs.existsSync(path.join(kit, 'areas')), 'nothing written');
    assert.equal(fs.readFileSync(path.join(kit, 'catalog.md'), 'utf8'), LEGACY.replace('| `billing` | `/billing`', '|  | `/billing`'));
  } finally {
    rm(kit);
  }
});

test('the template ships the sample and shared area files, the generated catalog, and the commands', T, () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(TEMPLATE, 'package.json'), 'utf8'));
  assert.match(pkg.scripts.catalog, /node scripts\/catalog\.mjs/);
  assert.match(pkg.scripts['migrate-catalog'], /node scripts\/migrate-catalog\.mjs/);
  const kit = tmp('e2e-kit-template-');
  try {
    fs.cpSync(TEMPLATE, kit, { recursive: true });
    assert.equal(run(kit, 'catalog.mjs', '--check').status, 0, 'the shipped catalog is the generated one');
    assert.equal(brief(kit, 'all').status, 0);
    assert.match(brief(kit, 'sample').stdout, /tests: .*signed in/, 'the sample area shows the smoke spec\'s test title');
    const check = run(kit, 'check-kit.mjs');
    assert.doesNotMatch(check.stderr, /areas\/|stale/, check.stderr);
  } finally {
    rm(kit);
  }
});

test('the retro adds unmapped paths to their area and supersedes what a run proved wrong, never deleting', T, () => {
  const r = fs.readFileSync(path.join(DIR, 'references', 'retro.md'), 'utf8');
  assert.match(r, /\*\*Unmapped paths\.\*\* A path `npm run brief -- --from-diff <base>` printed as `unmapped`/);
  assert.match(r, /\*\*Superseding\.\*\* A line a run proved wrong is not deleted[^\n]*`## Retired`[^\n]*date/);
  const arch = fs.readFileSync(path.join(DIR, 'references', 'architecture.md'), 'utf8');
  for (const f of ['areas/sample.md', 'areas/all.md', 'scripts/catalog.mjs', 'scripts/migrate-catalog.mjs']) assert.ok(arch.includes(`assets/kit-template/${f}`), f);
  const readme = fs.readFileSync(path.join(TEMPLATE, 'README.md'), 'utf8');
  assert.match(readme, /npm run brief -- --from-diff <base>/);
  assert.match(readme, /`areas\/<tag>\.md`/);
});

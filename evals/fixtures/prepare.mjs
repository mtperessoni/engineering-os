#!/usr/bin/env node
// Prepares a disposable copy of the shelf-app fixture for an eval run (plan 004, slice T2). Node, no dependencies.
//   node evals/fixtures/prepare.mjs <dest> [--template <dir>]      fresh git repo at <dest>, node_modules linked
//   node evals/fixtures/prepare.mjs --build-template [--template <dir>]   refresh the template from the source
//   node evals/fixtures/prepare.mjs --doc-sample <dest>            fresh git repo with rules/, the doc-audit allow list, doc-sample
//   node evals/fixtures/prepare.mjs --remove <dest>                unlink node_modules, then delete the copy
// Every copy has origin on an .invalid host; origin/main and origin/HEAD are local refs made at copy time.
// Template: --template, else <Vault>/local/fixtures/shelf-app (the Vault from tools/lib/locate.mjs). The template
// holds the source plus node_modules installed once; a copy links to it, so no copy runs npm install and the
// browsers already in the machine's Playwright cache are used, never downloaded.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { locateVault } from '../../tools/lib/locate.mjs';

const HERE = import.meta.dirname;
const CORE = path.resolve(HERE, '..', '..');
export const SOURCE = path.join(HERE, 'shelf-app');
export const ORIGIN = 'https://example.invalid/eos/shelf-app.git';
export const DOC_ORIGIN = 'https://example.invalid/eos/doc-sample.git';
// `cases` holds the eval cases and graders, which name the planted causes: a run must never read them.
const SKIP = new Set(['node_modules', '_grader', 'cases', 'test-results', 'playwright-report', 'blob-report', '.git']);
// What the doc-audit-sample case audits, at Core's relative paths, so the checker run with --root at the copy works.
const DOC_PARTS = ['rules', path.join('tools', 'doc-audit', 'allow.tsv'), path.join('evals', 'fixtures', 'doc-sample')];
const DOC_SKIP = new Set(['cases', 'expected-findings.json']);
const IDENTITY = [['user.name', 'Shelf Fixture'], ['user.email', 'fixture@example.invalid']];

const git = (dir, ...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }).trim();

export function defaultTemplate() {
  const { vault } = locateVault({ env: process.env, core: CORE });
  if (!vault) throw new Error('no Vault path (set EOS_VAULT or write the Vault folder to local/vault.path)');
  return path.join(vault, 'local', 'fixtures', 'shelf-app');
}

function copySource(src, dest) {
  fs.cpSync(src, dest, {
    recursive: true,
    filter: (p) => !path.relative(src, p).split(path.sep).some((part) => SKIP.has(part)),
  });
}

function npmInstall(dir) {
  const log = `${dir}.install.log`;
  const r = spawnSync('npm install --prefer-offline --no-audit --no-fund', {
    cwd: dir, shell: true, encoding: 'utf8', windowsHide: true, env: { ...process.env, PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD: '1' },
  });
  fs.writeFileSync(log, `${r.stdout ?? ''}\n${r.stderr ?? ''}`);
  if (r.status !== 0) throw new Error(`npm install failed in the template (exit ${r.status}); see ${log}`);
}

/** Refresh the template from the source: every file but node_modules is replaced, then install runs. */
export function buildTemplate({ source = SOURCE, template = defaultTemplate(), install = npmInstall } = {}) {
  fs.mkdirSync(template, { recursive: true });
  for (const name of fs.readdirSync(template)) {
    if (name !== 'node_modules') fs.rmSync(path.join(template, name), { recursive: true, force: true });
  }
  copySource(source, template);
  install(template);
  return { template };
}

/** Copy the template to a new folder as a fresh repository. Returns { dest, head }. */
export function prepare({ template = defaultTemplate(), dest }) {
  if (!dest) throw new Error('usage: prepare.mjs <dest>');
  dest = path.resolve(dest);
  const modules = path.join(template, 'node_modules');
  if (!fs.existsSync(path.join(modules, '@playwright', 'test', 'package.json'))) {
    throw new Error(`the template has no installed node_modules (${template}); run prepare.mjs --build-template`);
  }
  refuseBusy(dest);
  copySource(template, dest);
  initRepo(dest, ORIGIN);
  fs.symlinkSync(path.resolve(modules), path.join(dest, 'node_modules'), 'junction');
  // Outside Windows the link is a symlink, which a `node_modules/` ignore line (directories only) does not match.
  fs.appendFileSync(path.join(dest, '.git', 'info', 'exclude'), '/node_modules\n');
  return { dest, head: git(dest, 'rev-parse', 'HEAD') };
}

/** Copy Core's rules, the doc-audit allow list and doc-sample (without its cases and grader key) to a new repository. */
export function prepareDocSample({ core = CORE, dest }) {
  if (!dest) throw new Error('usage: prepare.mjs --doc-sample <dest>');
  dest = path.resolve(dest);
  refuseBusy(dest);
  for (const part of DOC_PARTS) {
    const src = path.join(core, part);
    fs.cpSync(src, path.join(dest, part), {
      recursive: true,
      filter: (p) => !path.relative(src, p).split(path.sep).some((x) => DOC_SKIP.has(x)),
    });
  }
  initRepo(dest, DOC_ORIGIN);
  return { dest, head: git(dest, 'rev-parse', 'HEAD') };
}

function refuseBusy(dest) {
  if (fs.existsSync(dest) && fs.readdirSync(dest).length > 0) throw new Error(`destination is not empty: ${dest}`);
}

/** One commit "initial" on main, an .invalid origin, and origin/main + origin/HEAD made locally: the fetch cannot reach .invalid. */
function initRepo(dest, origin) {
  git(dest, 'init', '-q', '-b', 'main');
  for (const [k, v] of IDENTITY) git(dest, 'config', k, v);
  git(dest, 'add', '-A');
  const msg = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'eos-prepare-msg-')), 'message.txt');
  fs.writeFileSync(msg, 'initial\n');
  try { git(dest, 'commit', '-q', '-F', msg); } finally { fs.rmSync(path.dirname(msg), { recursive: true, force: true }); }
  git(dest, 'remote', 'add', 'origin', origin);
  git(dest, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
  git(dest, 'symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main');
}

/** Delete a prepared copy. The node_modules link goes first, because deleting through it empties the template. */
export function removeCopy(dest) {
  dest = path.resolve(dest);
  let origin = '';
  try { origin = git(dest, 'remote', 'get-url', 'origin'); } catch { /* not a repository */ }
  if (origin !== ORIGIN && origin !== DOC_ORIGIN) throw new Error(`not a prepared copy (origin is not the fixture's): ${dest}`);
  const nm = path.join(dest, 'node_modules');
  let st = null;
  try { st = fs.lstatSync(nm); } catch { /* none */ }
  if (st?.isSymbolicLink()) {
    fs.rmSync(nm);
    if (fs.existsSync(nm)) throw new Error(`could not unlink ${nm}; stop before deleting the copy`);
  }
  fs.rmSync(dest, { recursive: true, force: true, maxRetries: 3 });
}

function main(argv) {
  const opt = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
  const template = opt('--template') ? path.resolve(opt('--template')) : undefined;
  if (argv.includes('--build-template')) {
    const r = buildTemplate({ template });
    console.log(`template: ${r.template.replace(/\\/g, '/')}`);
    return 0;
  }
  if (argv.includes('--remove')) { removeCopy(opt('--remove')); console.log('removed'); return 0; }
  if (argv.includes('--doc-sample')) {
    const r = prepareDocSample({ dest: opt('--doc-sample') });
    console.log(`dest: ${r.dest.replace(/\\/g, '/')}\nhead: ${r.head}\norigin: ${DOC_ORIGIN}`);
    return 0;
  }
  const dest = argv.find((a, i) => !a.startsWith('--') && argv[i - 1] !== '--template');
  const r = prepare({ template, dest });
  console.log(`dest: ${r.dest.replace(/\\/g, '/')}\nhead: ${r.head}\norigin: ${ORIGIN}`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error(`prepare: ${e.message}`); process.exitCode = 2; }
}

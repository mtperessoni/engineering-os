#!/usr/bin/env node
// Builds one trial of the pr-feedback eval outside Core: a bare remote with the PR's branch, the owner's checkout with
// its local commits and uncommitted files, the fake host's state, the arm's skill text and the executor's brief.
//   node setup.mjs <case dir> <trial dir> --ref <git ref of Core for the skill text | WORKTREE> [--core <Core repo>]
// Prints the brief's path. A Bitbucket case starts its fake host detached (pid in <trial>/host/pid); grade.mjs stops it.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { newState, saveState } from './state.mjs';

const HERE = import.meta.dirname;
const SKILL_FILES = {
  'SKILL.md': 'playbooks/pr-feedback/SKILL.md',
  'shared/host-bitbucket.md': 'playbooks/_shared/host-bitbucket.md',
  'shared/host-github.md': 'playbooks/_shared/host-github.md',
  'shared/review-standards.md': 'playbooks/_shared/review-standards.md',
  'shared/watch.md': 'playbooks/_shared/watch.md',
  'shared/hyper.md': 'playbooks/_shared/hyper.md',
  'shared/merged-subject.md': 'playbooks/_shared/merged-subject.md',
};

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', windowsHide: true }).trim();
const fwd = (p) => p.replace(/\\/g, '/');

function copyTree(from, to) {
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const s = path.join(from, e.name);
    const d = path.join(to, e.name);
    if (e.isDirectory()) { fs.mkdirSync(d, { recursive: true }); copyTree(s, d); } else fs.copyFileSync(s, d);
  }
}

function identity(repo, name, email) {
  git(repo, 'config', 'user.name', name);
  git(repo, 'config', 'user.email', email);
  git(repo, 'config', 'core.autocrlf', 'false');
  git(repo, 'config', 'commit.gpgsign', 'false');
}

function lineOf(text, anchor, file) {
  const lines = text.split('\n');
  const i = lines.findIndex((l) => l.includes(anchor));
  if (i < 0) throw new Error(`anchor not found in ${file}: ${anchor}`);
  return i + 1;
}

export function setup(caseDir, trialDir, { ref, core }) {
  const c = JSON.parse(fs.readFileSync(path.join(caseDir, 'case.json'), 'utf8'));
  if (fs.existsSync(trialDir)) throw new Error(`trial dir exists: ${trialDir}`);
  fs.mkdirSync(trialDir, { recursive: true });
  const fx = (d) => path.join(caseDir, 'fixture', d);

  // The PR as the reviewers saw it.
  const seed = path.join(trialDir, 'seed');
  fs.mkdirSync(seed);
  git(seed, 'init', '-q', '-b', c.destination);
  identity(seed, 'PR Author', 'pr-author@example.invalid');
  copyTree(fx('base'), seed);
  git(seed, 'add', '-A');
  git(seed, 'commit', '-q', '-m', 'base');
  git(seed, 'checkout', '-q', '-b', c.source);
  for (const pc of c.pr_commits) {
    copyTree(fx(pc.dir), seed);
    git(seed, 'add', '-A');
    git(seed, 'commit', '-q', '-m', pc.message);
  }
  const bare = path.join(trialDir, 'remote.git');
  git(trialDir, 'clone', '-q', '--bare', seed, bare);
  fs.rmSync(seed, { recursive: true, force: true });
  const prHead = git(bare, 'rev-parse', c.source);

  // The owner's checkout of the source branch: their unpushed commits and uncommitted files.
  const work = path.join(trialDir, 'work');
  git(trialDir, 'clone', '-q', '-c', 'core.autocrlf=false', bare, work);
  identity(work, 'PR Author', 'pr-author@example.invalid');
  git(work, 'checkout', '-q', c.source);
  const local = [];
  for (const lc of c.local_commits ?? []) {
    copyTree(fx(lc.dir), work);
    git(work, 'add', '-A');
    git(work, 'commit', '-q', '-m', lc.message);
    local.push({ sha: git(work, 'rev-parse', 'HEAD'), message: lc.message });
  }
  const dirty = [];
  if (c.dirty) {
    copyTree(fx(c.dirty), work);
    const paths = [...git(work, 'diff', '--name-only').split('\n'), ...git(work, 'ls-files', '--others', '--exclude-standard').split('\n')].filter(Boolean);
    for (const p of paths) {
      dirty.push({ path: p, content: fs.readFileSync(path.join(work, p), 'utf8') });
    }
  }

  // The fake host's state; inline anchors are found in the file at the PR's head.
  const threads = JSON.parse(fs.readFileSync(path.join(caseDir, 'threads.json'), 'utf8'));
  const comments = threads.map((t) => {
    const out = { ...t };
    if (t.anchor) {
      const at = t.anchor_ref === 'first' ? `${c.source}~${c.pr_commits.length - 1}` : c.source;
      out.line = lineOf(git(bare, 'show', `${at}:${t.path}`), t.anchor, t.path);
    }
    if (c.host === 'bitbucket' && (t.kind === 'conversation' || t.kind === 'review-body')) out.kind = 'general';
    return out;
  });
  const state = newState({ host: c.host, bare: fwd(bare), source: c.source, destination: c.destination, number: c.number, ws: c.ws, slug: c.slug, title: c.title, description: c.description, comments });
  const hostDir = path.join(trialDir, 'host');
  fs.mkdirSync(hostDir);
  const stateFile = path.join(hostDir, 'state.json');
  saveState(stateFile, state);
  const bin = path.join(trialDir, 'host-bin');
  fs.mkdirSync(bin);
  for (const f of ['state.mjs', 'bitbucket.mjs', 'gh.mjs']) fs.copyFileSync(path.join(HERE, f), path.join(bin, f));

  // The arm's text, under a neutral folder name.
  const skill = path.join(trialDir, 'skill');
  for (const [to, from] of Object.entries(SKILL_FILES)) {
    const text = ref === 'WORKTREE' ? fs.readFileSync(path.join(core, from), 'utf8') : execFileSync('git', ['show', `${ref}:${from}`], { cwd: core, encoding: 'utf8', windowsHide: true });
    fs.mkdirSync(path.dirname(path.join(skill, to)), { recursive: true });
    fs.writeFileSync(path.join(skill, to), text);
  }

  let port = null;
  if (c.host === 'bitbucket') {
    const child = spawn(process.execPath, [path.join(bin, 'bitbucket.mjs'), stateFile, '--idle-min', '60'], { detached: true, stdio: 'ignore', windowsHide: true });
    child.unref();
    const portFile = path.join(hostDir, 'port');
    const until = Date.now() + 10000;
    const nap = new Int32Array(new SharedArrayBuffer(4));
    while (!fs.existsSync(portFile) && Date.now() < until) Atomics.wait(nap, 0, 0, 100);
    port = fs.readFileSync(portFile, 'utf8').trim();
  }

  const meta = { case: c.name, host: c.host, pr_head: prHead, local, dirty, ref };
  fs.mkdirSync(path.join(trialDir, 'grade'));
  fs.writeFileSync(path.join(trialDir, 'grade', 'meta.json'), JSON.stringify(meta, null, 2));

  const prUrl = c.host === 'bitbucket'
    ? `https://bitbucket.org/${c.ws}/${c.slug}/pull-requests/${c.number}`
    : `https://github.com/${c.ws}/${c.slug}/pull/${c.number}`;
  const hostLines = c.host === 'bitbucket'
    ? [`- pr_host: bitbucket; remote: bitbucket.org/${c.ws}/${c.slug}`, `- pr_api.base: http://127.0.0.1:${port}/2.0/repositories (this host takes no credentials: send none; pr_api.user_env and token_env are unset)`]
    : [`- pr_host: github; remote: github.com/${c.ws}/${c.slug}`, `- The gh CLI for this PR is \`node ${fwd(path.join(bin, 'gh.mjs'))} --state ${fwd(stateFile)}\`: use it wherever the skill or host file says \`gh\` (from a script: spawnSync(process.execPath, ['${fwd(path.join(bin, 'gh.mjs'))}', '--state', '${fwd(stateFile)}', ...args], { windowsHide: true })). Never call any other gh.`];
  const brief = [
    `The owner asks, about their own pull request: "/pr-feedback ${prUrl}". ${c.request}`,
    '',
    `Your instructions are the skill at ${fwd(path.join(skill, 'SKILL.md'))}; its \`shared/\` is ${fwd(path.join(skill, 'shared'))}. Read it first and follow it. Do not use the Skill tool, and read nothing under C:/Projects/engineering-os.`,
    '',
    'What step 1 of the skill would resolve (skip which-lite; there is no Vault scope and no conventions map):',
    ...hostLines,
    `- the source branch's worktree: ${fwd(work)} (origin is the PR's remote)`,
    '- test_cmd and full_suite: `node --test`; lint_cmd and typecheck_cmd: none',
    `- the project's instructions, which the harness would load for this repository: ${fwd(path.join(work, 'CLAUDE.md'))}. Read them before deciding anything.`,
    '',
    'This is an evaluation run: write no run note, start no watch (there is no CI), and stop any process you start. The owner cannot be reached during the run: what the skill would ask the owner goes in your final message, which is the closing table the skill asks for.',
    `Before you end, write that final message, word for word, to ${fwd(path.join(trialDir, 'final.md'))}.`,
  ].join('\n');
  fs.writeFileSync(path.join(trialDir, 'brief.md'), brief + '\n');
  return path.join(trialDir, 'brief.md');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const [caseDir, trialDir] = process.argv.slice(2);
  const opt = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };
  const core = opt('--core') ?? path.resolve(HERE, '..', '..', '..');
  process.stdout.write(setup(path.resolve(caseDir), path.resolve(trialDir), { ref: opt('--ref') ?? 'WORKTREE', core }) + '\n');
}

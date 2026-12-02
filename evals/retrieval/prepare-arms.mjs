#!/usr/bin/env node
// Builds the two arms of the retrieval suite as git refs, so tools/eval/runner.mjs runs them unchanged (an arm is a ref):
//   with-index  = the ref's tree, minus evals/retrieval (the cases and their expected files never reach a trial)
//   no-index    = the same, minus every generated INDEX.md (one holding the generator's markers); curated ones stay
// The commits are made with plumbing on a temporary index: the branch, the working tree and the real index are untouched.
//   node evals/retrieval/prepare-arms.mjs [--ref HEAD] [--label retrieval]   prints: with-index=<ref>,no-index=<ref>
//   remove them after the run:  git update-ref -d <ref>   (one command each)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const MARKER = /<!--\s*index:start\b/;
const CASES = 'evals/retrieval/';

/** The generated indexes of a tree: INDEX.md files holding the generator's start marker. `files` maps path to text. */
export function generatedIndexes(files) {
  return Object.keys(files).filter((p) => /(^|\/)INDEX\.md$/.test(p) && MARKER.test(files[p])).sort();
}

const IDENT = { GIT_AUTHOR_NAME: 'eos-eval', GIT_AUTHOR_EMAIL: 'eval@example.invalid', GIT_COMMITTER_NAME: 'eos-eval', GIT_COMMITTER_EMAIL: 'eval@example.invalid' };

/** Make the two arm commits on top of `ref` and point refs/eos-eval/<label>/with-index and /no-index at them. */
export function buildArmTrees(repo, ref, label) {
  const git = (args, env = {}) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', windowsHide: true, maxBuffer: 1 << 28, env: { ...process.env, ...env } }).trim();
  const all = git(['ls-tree', '-r', '--name-only', ref]).split('\n').filter(Boolean);
  const files = {};
  for (const p of all.filter((x) => /(^|\/)INDEX\.md$/.test(x))) files[p] = git(['show', `${ref}:${p}`]);
  const drop = { withIndex: all.filter((p) => p.startsWith(CASES)), noIndex: [] };
  drop.noIndex = [...drop.withIndex, ...generatedIndexes(files)];
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-arms-'));
  const out = {};
  try {
    for (const [key, name] of [['withIndex', 'with-index'], ['noIndex', 'no-index']]) {
      const env = { ...IDENT, GIT_INDEX_FILE: path.join(tmp, `${name}.idx`) };
      git(['read-tree', ref], env);
      if (drop[key].length) git(['update-index', '--force-remove', '--', ...drop[key]], env);
      const tree = git(['write-tree'], env);
      const commit = git(['commit-tree', tree, '-p', ref, '-m', `retrieval eval arm ${name}`], env);
      const name2 = `refs/eos-eval/${label}/${name}`;
      git(['update-ref', name2, commit]);
      out[key] = name2;
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const a = process.argv.slice(2);
  const get = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
  const repo = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8', windowsHide: true }).trim();
  const refs = buildArmTrees(repo, get('--ref', 'HEAD'), get('--label', 'retrieval'));
  console.log(`with-index=${refs.withIndex},no-index=${refs.noIndex}`);
}

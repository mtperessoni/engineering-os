#!/usr/bin/env node
// `npm run learn -- --area <tag> --kind <kind> --fact "<text>" --proof "<proof line>"`: the first time a run learns a fact
// of the environment, it is written here, before the fact is used again (plan 079 B5). It appends one fact line and its
// proof line to `areas/<tag>.md` of the kit tree this script lives in (a run's kit worktree) and commits that one file.
//  - It refuses a fact with no proof line (`proved: <date> <run|harvest> by <spec or command>` or `observed: <date> <run>`),
//    an area that has no file, an unknown kind, or a fact that is not one line.
//  - It never rewrites a line that exists: the fact goes in at the end of its section.
//   kinds: route, code-path, capability, identity, page-object, spec, recipe, map, data, trap (default)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { KINDS, addFact, areaTags, parseProof } from './areas-lib.mjs';

const argv = process.argv.slice(2);
const flag = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
const KIT = path.resolve(flag('--kit') ?? path.join(import.meta.dirname, '..'));
const fail = (message) => {
  console.error(`learn: ${message}`);
  process.exit(1);
};

const tag = (flag('--area') ?? '').replace(/^@/, '');
const tags = areaTags(KIT);
if (!/^[A-Za-z0-9][\w.-]*$/.test(tag) || !tags.includes(tag)) fail(`unknown area "${tag}"; areas: ${tags.join(', ') || 'none'}`);
const kind = flag('--kind') ?? 'trap';
if (!KINDS[kind]) fail(`unknown kind "${kind}"; kinds: ${Object.keys(KINDS).join(', ')}`);
const fact = flag('--fact') ?? '';
if (!fact.trim()) fail('a fact is required: --fact "<text>"');
if (/[\r\n]/.test(fact)) fail('a fact is one line');
const proof = (flag('--proof') ?? '').trim();
if (!parseProof(proof)) fail('a fact needs a proof line: --proof "proved: <date> <run|harvest> by <spec or command>" or "observed: <date> <run>"');

const rel = `areas/${tag}.md`;
const file = path.join(KIT, rel);
const original = fs.readFileSync(file, 'utf8');
const next = addFact(original, kind, fact.trim(), proof);
if (next === null) {
  console.log(`learn: already known in ${rel}`);
  process.exit(0);
}
fs.writeFileSync(file, next);

const git = (...args) => spawnSync('git', ['-C', KIT, ...args], { encoding: 'utf8', windowsHide: true });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-learn-'));
const message = path.join(dir, 'message.txt');
fs.writeFileSync(message, `learn(${tag}): ${fact.trim().slice(0, 72)}\n\n${proof}\n`);
let result = git('add', '--', rel);
if (result.status === 0) result = git('commit', '-q', '-F', message, '--only', '--', rel);
fs.rmSync(dir, { recursive: true, force: true });
if (result.status !== 0) {
  fs.writeFileSync(file, original);
  git('reset', '-q', '--', rel);
  fail(`could not commit ${rel} in ${KIT}: ${(result.stderr || result.stdout).trim()}`);
}
console.log(`learn: ${KINDS[kind]} of ${tag}: committed ${git('rev-parse', '--short', 'HEAD').stdout.trim()}`);

// Guard: every child process Core starts passes `windowsHide: true`.
// On Windows, a console program started from a process that has no console (a detached catch-up, a GUI host)
// gets a new console window, and with Windows Terminal as the default terminal each one opens a tab that steals
// focus. The run-log catch-up runs detached, and its `git` calls (which-lite, run-log) opened one window per call.
// Hiding every call keeps a tool safe whatever starts it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 20000 };
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const DIRS = ['tools', 'evals'];
const NAMES = ['execFileSync', 'execSync', 'spawnSync', 'spawn', 'execFile', 'exec', 'fork'];
// Member calls (`cp.spawnSync(`, `require(...).execSync(`); `.exec(` is left out because RegExp#exec shares the name.
const MEMBER = /\.(execFileSync|execSync|spawnSync|spawn|execFile|fork)\(/g;
const ALIAS = /\b(?:execFileSync|execSync|spawnSync|spawn|execFile|exec|fork)\s+as\s+(\w+)/g;

function sources(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules' && !e.name.startsWith('.')) out.push(...sources(p)); }
    else if (/\.(mjs|cjs|js)$/.test(e.name) && !/\.test\.mjs$/.test(e.name)) out.push(p);
  }
  return out;
}

/** The text of a call's arguments: from its `(` to the matching `)`. */
function argsAt(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')' && --depth === 0) return text.slice(open + 1, i);
  }
  return text.slice(open + 1);
}

/** Child-process calls in a source whose arguments do not set windowsHide: true. */
export function unhidden(text) {
  if (!/child_process['"]/.test(text)) return [];
  const names = new Set(NAMES);
  for (const m of text.matchAll(ALIAS)) names.add(m[1]);
  const bare = new RegExp(`(?<![.\\w])(${[...names].join('|')})\\(`, 'g');
  const calls = [...text.matchAll(bare), ...text.matchAll(MEMBER)].sort((a, b) => a.index - b.index);
  const misses = [];
  for (const m of calls) {
    const args = argsAt(text, m.index + m[0].length - 1);
    if (!/windowsHide:\s*true/.test(args)) misses.push(`${text.slice(0, m.index).split('\n').length}: ${m[1]}`);
  }
  return misses;
}

test('unhidden flags a call without windowsHide and passes one with it', T, () => {
  const head = "import { spawnSync } from 'node:child_process';\n";
  assert.deepEqual(unhidden(`${head}spawnSync('git', ['status'], { encoding: 'utf8' });`), ['2: spawnSync']);
  assert.deepEqual(unhidden(`${head}spawnSync('git', ['status'], { encoding: 'utf8', windowsHide: true });`), []);
  assert.deepEqual(unhidden(`${head}const m = /x/.exec(s);`), [], 'a RegExp exec is not a process');
});

test('unhidden sees namespace, require, alias and double-quote forms', T, () => {
  assert.deepEqual(unhidden(`import * as cp from "child_process";\ncp.spawnSync('git', []);`), ['2: spawnSync']);
  assert.deepEqual(unhidden(`const x = require('child_process').execSync('git status');`), ['1: execSync']);
  assert.deepEqual(unhidden(`import { spawn as sp } from 'node:child_process';\nsp('git', []);`), ['2: sp']);
  assert.deepEqual(unhidden(`import { spawn as sp } from 'node:child_process';\nsp('git', [], { windowsHide: true });`), []);
});

test('every child process in tools/ and evals/ is started with windowsHide: true', T, () => {
  const misses = [];
  for (const d of DIRS) for (const f of sources(path.join(ROOT, d))) {
    for (const miss of unhidden(fs.readFileSync(f, 'utf8'))) misses.push(`${path.relative(ROOT, f).replace(/\\/g, '/')}:${miss}`);
  }
  assert.deepEqual(misses, []);
});

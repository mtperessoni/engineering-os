import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { escaped, stalled } from './score.mjs';

test('a trial with no grade shows no count of escaped defects, never zero', () => {
  assert.equal(escaped(null), '?');
  assert.equal(escaped({ checks: { K1: true } }), '?');
});

test('the printed table shows ? for a trial nobody graded', { timeout: 20000 }, () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'real-tasks-')); const dir = path.join(work, 'trials', 'x--plain--1');
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'run.json'), JSON.stringify({ case: 'x', arm: 'plain', done: true, min: 1, detail: [{ cost: 1, error: false, usage: [] }] }));
    const out = execFileSync(process.execPath, [path.join(import.meta.dirname, 'score.mjs'), '--work', work], { encoding: 'utf8', windowsHide: true });
    assert.match(out, /^x \| plain \| 1 \| \? \| \? \|/m);
  } finally { fs.rmSync(work, { recursive: true, force: true }); }
});

test('a graded trial counts the defects it let through', () => {
  assert.equal(escaped({ escaped: [] }), 0);
  assert.equal(escaped({ escaped: ['R1', 'K6'] }), 2);
});

const line = (at, content) => JSON.stringify({ timestamp: new Date(at).toISOString(), message: { content } });
const use = (at, id, name = 'Bash') => line(at, [{ type: 'tool_use', id, name }]);
const result = (at, id) => line(at, [{ type: 'tool_result', tool_use_id: id }]);

test('only the time of a tool call past two minutes is a stall, and stalls that overlap count once', () => {
  assert.equal(stalled([use(0, 'a'), result(100e3, 'a')]), 0);
  assert.equal(stalled([use(0, 'a'), use(0, 'b'), result(180e3, 'a'), result(180e3, 'b')]), 60e3);
});

test('a wait on a subagent is work, not a stall', () => {
  assert.equal(stalled([use(0, 'a', 'Agent'), result(600e3, 'a')]), 0);
});

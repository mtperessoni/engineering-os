// product-ticket writes the sections its consumers read by heading: the rules that hold `Test data`, so a consumer
// finds each acceptance item's data and screen in the ticket instead of hunting for them (plan 057). Offline, read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 10000 };
const DIR = path.join(path.resolve(import.meta.dirname, '..', '..'), 'playbooks', 'product-ticket');
const read = (...p) => fs.readFileSync(path.join(DIR, ...p), 'utf8');

test('Test data names, per acceptance item, how its record is made and the route and role that reach it', T, () => {
  const schema = read('references', 'ticket-schema.md');
  assert.match(schema, /`## Test data`: one line per `AC-n`/);
  assert.match(schema, /a seed file, a fixture, a factory or the endpoint that creates it/);
  assert.match(schema, /<route> as <role>/);
  assert.match(read('assets', 'ticket-story.md'), /AC-n: <seed, fixture, factory or endpoint, as a pointer> — <route> as <role>/);
});

test('Recon verifies the data pointers within a small extra budget, and the gate checks the section', T, () => {
  assert.match(read('references', 'recon.md'), /at most 2 more for `Test data`/);
  assert.match(read('references', 'quality-gate.md'), /Stories: `## Test data` has a line per `AC-n`/);
});

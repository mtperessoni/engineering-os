// Offline tests for the strict project.yaml subset parser (0.0 D2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, YamlSubsetError } from './yaml-subset.mjs';

const T = { timeout: 5000 };
const REGISTRY = `# a registry in the supported subset
id: p1
name: "ACME web product"
repos:                             # keyed repositories
  fe:  { remote: "github.com/acme/web", paths: ["C:/src/web", "C:/src/web-*"] }
  bff: { remote: 'github.com/acme/bff', paths: [] }
sensitivity: confidential
confidential_terms: [acme, acme-web, "acme # not a comment"]
remote: local-only
related: []
bindings:
  pr_base: { fe: main, bff: release }
  tracker: { kind: jira, key: ACME }
  limits:
    retries: 3
    headed: true
overrides: {}
`;

test('parses the registry subset', T, () => {
  const o = parse(REGISTRY);
  assert.equal(o.id, 'p1');
  assert.equal(o.name, 'ACME web product');
  assert.deepEqual(o.repos.fe, { remote: 'github.com/acme/web', paths: ['C:/src/web', 'C:/src/web-*'] });
  assert.deepEqual(o.repos.bff.paths, []);
  assert.deepEqual(o.confidential_terms, ['acme', 'acme-web', 'acme # not a comment']);
  assert.deepEqual(o.related, []);
  assert.deepEqual(o.overrides, {});
  assert.deepEqual(o.bindings.pr_base, { fe: 'main', bff: 'release' });
  assert.equal(o.bindings.limits.retries, 3);
  assert.equal(o.bindings.limits.headed, true);
});

test('CRLF input parses the same as LF', T, () => {
  assert.deepEqual(parse(REGISTRY.replace(/\n/g, '\r\n')), parse(REGISTRY));
});

for (const [name, text] of [
  ['an anchor', 'a: &x 1\nb: *x\n'],
  ['a tag', 'a: !secret 1\n'],
  ['a literal block string', 'a: |\n  line\n'],
  ['a folded block string', 'a: >\n  line\n'],
  ['a block sequence', 'terms:\n  - acme\n'],
  ['a tab indent', 'a:\n\tb: 1\n'],
  ['a duplicate key', 'a: 1\na: 2\n'],
  ['four levels of block maps', 'a:\n  b:\n    c:\n      d: 1\n'],
  ['an odd indent', 'a:\n   b: 1\n'],
  ['an unclosed flow list', 'a: [x, y\n'],
  ['a nested flow map', 'a: { b: { c: 1 } }\n'],
  ['a list inside a list', 'a: [[x]]\n'],
  ['an unterminated quote', 'a: "x\n'],
  ['a line without a key', 'just text\n'],
  ['a document marker', '---\na: 1\n'],
]) {
  test(`rejects ${name} (fail closed)`, T, () => {
    assert.throws(() => parse(text), YamlSubsetError);
  });
}

test('the error names the line', T, () => {
  try { parse('a: 1\nb: &x 2\n'); assert.fail('should throw'); } catch (e) { assert.equal(e.line, 2); }
});

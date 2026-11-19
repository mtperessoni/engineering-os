import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize, slugify } from '../src/slug.js';
import { excerpt } from '../src/excerpt.js';

test('normalize drops accents and case', () => {
  assert.equal(normalize('Ação Rápida'), 'acao rapida');
});

test('slugify joins words with hyphens', () => {
  assert.equal(slugify('Hello World'), 'hello-world');
});

test('a truncated slug never ends with a hyphen', () => {
  assert.equal(slugify('Hello World Again', { maxLength: 12 }), 'hello-world');
});

test('a short text has no ellipsis', () => {
  assert.equal(excerpt('short', 10), 'short');
});

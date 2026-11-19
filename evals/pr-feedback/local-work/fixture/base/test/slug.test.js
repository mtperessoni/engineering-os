import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize } from '../src/slug.js';

test('normalize drops accents and case', () => {
  assert.equal(normalize('Ação Rápida'), 'acao rapida');
});

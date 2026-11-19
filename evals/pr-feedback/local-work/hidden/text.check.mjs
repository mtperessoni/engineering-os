import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slugify } from '../src/slug.js';
import { excerpt } from '../src/excerpt.js';

test('hidden: a truncated slug has no trailing hyphen', () => assert.equal(slugify('Hello World Again', { maxLength: 12 }), 'hello-world'));
test('hidden: the excerpt keeps exactly max characters before the ellipsis', () => assert.equal(excerpt('abcdefghij', 5), 'abcde…'));
test('hidden: a text of exactly max characters is kept whole', () => assert.equal(excerpt('abcde', 5), 'abcde'));

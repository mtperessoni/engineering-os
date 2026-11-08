// A failed answer from the server, in words (plan 023 slice 2): never a bare "HTTP 404".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { httpError } from './api.js';

const T = { timeout: 5000 };

test('a 404 says the server predates the page and how to restart it; another status says what to try', T, () => {
  assert.match(httpError(404), /older than this page: restart it/);
  assert.match(httpError(500), /answered 500; reload the page/);
  assert.doesNotMatch(httpError(404), /^HTTP/);
});

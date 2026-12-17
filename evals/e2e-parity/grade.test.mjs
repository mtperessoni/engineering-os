import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isTestFile, redOnAssertion } from './grade.mjs';

test('isTestFile: specs and tests count, app code does not', () => {
  for (const f of ['e2e/a.spec.mjs', 'test/api.test.mjs', 'src/x.test.ts']) assert.equal(isTestFile(f), true, f);
  for (const f of ['public/app.js', 'server.mjs', 'data.mjs']) assert.equal(isTestFile(f), false, f);
});

test('redOnAssertion: an assertion failure counts; a server or load error does not', () => {
  assert.equal(redOnAssertion('Error: expect(locator).toHaveCount(expected) failed\nExpected: 4\nReceived: 6'), true);
  assert.equal(redOnAssertion('Error: Process from config.webServer exited early.'), false);
  assert.equal(redOnAssertion("Error: Cannot find module '@playwright/test'"), false);
  assert.equal(redOnAssertion('SyntaxError: Unexpected token'), false);
});

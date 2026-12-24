import assert from 'node:assert/strict';
import { test } from 'node:test';
import { messageCost, PRICES_AS_OF } from './prices.mjs';
import { usd } from './shared/format.mjs';

const T = { timeout: 5000 };
const M = 1_000_000;
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test('price: each kind of token at its own rate, and the date of the table is said', T, () => {
  close(messageCost('claude-opus-5-5', { input_tokens: M }), 4);
  close(messageCost('claude-opus-5-5', { output_tokens: M }), 20);
  close(messageCost('claude-opus-5-5', { cache_read_input_tokens: M }), 0.2);
  close(messageCost('claude-sonnet-5', { input_tokens: M, output_tokens: M, cache_read_input_tokens: M }), 12.2);
  assert.match(PRICES_AS_OF, /^\d{4}-\d{2}-\d{2}$/);
});

// Plan 051: the audit of 2026-11-14 found the main model of half the audited runs unpriced, so its messages cost $0
// in the cost-by-class measure and null in the code pass. Sonnet 5.5 reads at 0.10, not Sonnet 5's 0.20.
test('price: Fable 5.2 and Mythos 5.2 have their own row, and Sonnet 5.5 its own cache-read rate', T, () => {
  close(messageCost('claude-fable-5-2', { input_tokens: M, output_tokens: M, cache_read_input_tokens: M }), 48.2);
  close(messageCost('claude-mythos-5-2', { input_tokens: M }), 8);
  close(messageCost('claude-fable-5-1', { input_tokens: M, cache_read_input_tokens: M }), 10.25);
  close(messageCost('claude-fable-5', { cache_read_input_tokens: M }), 1);
  close(messageCost('claude-sonnet-5-5', { input_tokens: M, output_tokens: M, cache_read_input_tokens: M }), 12.1);
  assert.ok(PRICES_AS_OF >= '2026-11-03');
});

// The `opus` and `sonnet` aliases open the 5.6 models; without a row, their messages had no cost.
test('price: Opus 5.6 and Sonnet 5.6 have their own row', T, () => {
  close(messageCost('claude-opus-5-6', { input_tokens: M, output_tokens: M, cache_read_input_tokens: M }), 24.2);
  close(messageCost('claude-sonnet-5-6', { input_tokens: M, output_tokens: M, cache_read_input_tokens: M }), 12.1);
  assert.ok(PRICES_AS_OF >= '2026-12-24');
});

test('price: a cache write costs 1.25x on the 5-minute TTL and 2x on the 1-hour one', T, () => {
  close(messageCost('claude-opus-5-5', { cache_creation_input_tokens: M, cache_creation: { ephemeral_5m_input_tokens: M, ephemeral_1h_input_tokens: 0 } }), 5);
  close(messageCost('claude-opus-5-5', { cache_creation_input_tokens: M, cache_creation: { ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: M } }), 8);
  close(messageCost('claude-opus-5-5', { cache_creation_input_tokens: 2 * M, cache_creation: { ephemeral_5m_input_tokens: M, ephemeral_1h_input_tokens: M } }), 13);
  close(messageCost('claude-opus-5-5', { cache_creation_input_tokens: M }), 5);
});

test('price: Haiku 5.5 changes tier above 100k tokens of prompt, reads and writes included', T, () => {
  close(messageCost('claude-haiku-5-5', { input_tokens: 100_000, output_tokens: 100_000 }), 0.01 + 0.05);
  close(messageCost('claude-haiku-5-5', { input_tokens: 1, cache_read_input_tokens: 100_000, output_tokens: 100_000 }), 0.5 / M + 0.005 + 0.25);
});

test('price: a dated model id finds its price; an unknown model has none, never a guess', T, () => {
  close(messageCost('claude-haiku-4-5-20251001', { input_tokens: M, output_tokens: M }), 6);
  close(messageCost('claude-opus-4-8', { input_tokens: M }), 5);
  assert.equal(messageCost('claude-legacy-200k', { input_tokens: M }), null);
  assert.equal(messageCost('<synthetic>', { input_tokens: 0 }), null);
  assert.equal(messageCost(null, { input_tokens: M }), null);
});

test('price: dollars read at a glance, and nothing known is a dash', T, () => {
  assert.equal(usd(null), '—');
  assert.equal(usd(0), 'US$ 0');
  assert.equal(usd(0.004), 'under US$ 0.01');
  assert.equal(usd(1.234), 'US$ 1.23');
  assert.equal(usd(214.5), 'US$ 215');
  assert.equal(usd(2145.2), 'US$ 2,145');
});

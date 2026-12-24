// @ts-check
// List prices in US dollars per million tokens, from Anthropic's model documentation on the date below (PRD CKP-TOK-05).
// Changed by an edit here. A cost from this table is an estimate at list price: it is not a bill, and a subscription
// is not billed this way. A model that is not here has no price, never a guess.
// 2026-11-03: Fable and Mythos 5.2 added and Sonnet 5.5's cache reads set apart from Sonnet 5's, from the Claude API
// reference bundled with Claude Code (its model table cached on that date); the other rows are as read on 2026-10-06.
// 2026-12-24: Opus 5.6 and Sonnet 5.6 added at the 5.5 prices, from Anthropic's pricing page.
export const PRICES_AS_OF = '2026-12-24';

const WRITE_5M = 1.25; // cache write, 5-minute TTL, as a multiple of the input price
const WRITE_1H = 2; // cache write, 1-hour TTL

/** @typedef {{in: number, out: number, read: number}} Rate */
/** First match wins. Haiku 5.5's reads are the general 0.1x of input; the documentation does not list them apart.
 *  @type {[RegExp, Rate, {above: number, rate: Rate}?][]} */
const TABLE = [
  [/claude-(?:fable|mythos)-5-2/, { in: 8, out: 40, read: 0.2 }],
  [/claude-(?:fable|mythos)-5-1/, { in: 10, out: 50, read: 0.25 }],
  [/claude-(?:fable|mythos)-5(?!-\d)/, { in: 10, out: 50, read: 1 }],
  [/claude-opus-5-[56]/, { in: 4, out: 20, read: 0.2 }],
  [/claude-opus-5(?!-\d)|claude-opus-4-8/, { in: 5, out: 25, read: 0.5 }],
  [/claude-sonnet-5-[56]/, { in: 2, out: 10, read: 0.1 }],
  [/claude-sonnet-5(?!-\d)/, { in: 2, out: 10, read: 0.2 }],
  [/claude-haiku-5-5/, { in: 0.1, out: 0.5, read: 0.01 }, { above: 100_000, rate: { in: 0.5, out: 2.5, read: 0.05 } }],
  [/claude-haiku-4-5/, { in: 1, out: 5, read: 0.1 }],
];

/** Whether a model has one price whatever the message size: the only kind that totals (not messages) can be priced at. */
export function hasFlatPrice(model) {
  const row = TABLE.find(([re]) => re.test(String(model ?? '')));
  return Boolean(row && !row[2]);
}

/** One message's estimated cost in dollars from the API's own usage; null for a model with no price. */
export function messageCost(model, u) {
  const row = TABLE.find(([re]) => re.test(String(model ?? '')));
  if (!row) return null;
  const input = u.input_tokens || 0, read = u.cache_read_input_tokens || 0, write = u.cache_creation_input_tokens || 0;
  const tier = row[2] && input + read + write > row[2].above ? row[2].rate : row[1];
  // A write with no TTL split (an older transcript) counts at the lower rate.
  const write1h = u.cache_creation?.ephemeral_1h_input_tokens || 0;
  return (input * tier.in + (u.output_tokens || 0) * tier.out + read * tier.read
    + (write - write1h) * tier.in * WRITE_5M + write1h * tier.in * WRITE_1H) / 1_000_000;
}

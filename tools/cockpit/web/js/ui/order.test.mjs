// The order of the ticket page (plan 030 and plan 032 want the first screen): the viewer picks, and nothing leaves the page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../state.js';
import { arrange, orderSwitch, ticketOrder } from './order.js';

const T = { timeout: 5000 };

test('the summary comes first unless the viewer chose the story; a garbled choice falls back', T, () => {
  S.ticketOrder = undefined;
  assert.equal(ticketOrder(), 'summary');
  S.ticketOrder = 'story';
  assert.equal(ticketOrder(), 'story');
  for (const bad of ['garbage', 'constructor', '__proto__']) {
    S.ticketOrder = bad;
    assert.equal(ticketOrder(), 'summary', bad);
  }
});

test('both orders hold the same blocks, in the order chosen', T, () => {
  assert.equal(String(arrange('summary', { summary: 'A', work: 'B' })), 'AB');
  assert.equal(String(arrange('story', { summary: 'A', work: 'B' })), 'BA');
});

test('the switch says which order is on, to the eye and to a screen reader', T, () => {
  const out = String(orderSwitch('story'));
  assert.match(out, /role="group" aria-label="Page order"/);
  assert.match(out, /class="on" data-ticket-order="story"[^>]*aria-pressed="true"[^>]*>Story first</);
  assert.match(out, /class="" data-ticket-order="summary"[^>]*aria-pressed="false"[^>]*>Summary first</);
});

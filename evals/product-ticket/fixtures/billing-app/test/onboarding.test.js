import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db.js';
import { startOnboarding, submitStep, currentStep } from '../src/onboarding/wizard.js';

const company = { companyName: 'Padaria Sol', taxId: '12345678000190' };

test('onboarding runs company, billing contact and payment method in order', () => {
  const db = createDb();
  const customer = startOnboarding(db, { email: 'maria@padariasol.example' });
  assert.equal(currentStep(customer), 'company');
  assert.equal(submitStep(db, customer.id, 'company', company).next, 'billing-contact');
  assert.equal(submitStep(db, customer.id, 'billing-contact', { email: 'fin@padariasol.example' }).next, 'payment-method');
  const last = submitStep(db, customer.id, 'payment-method', { method: 'pix' });
  assert.equal(last.next, null);
  assert.equal(last.customer.onboarding.done, true);
});

test('a step out of order is refused and the customer resumes where they left', () => {
  const db = createDb();
  const customer = startOnboarding(db, { email: 'maria@padariasol.example' });
  assert.throws(() => submitStep(db, customer.id, 'payment-method', { method: 'card' }), { status: 409 });
  submitStep(db, customer.id, 'company', company);
  assert.equal(currentStep(db.customers.get(customer.id)), 'billing-contact');
});

test('the company step needs a 14-digit tax id', () => {
  const db = createDb();
  const customer = startOnboarding(db, { email: 'maria@padariasol.example' });
  assert.throws(() => submitStep(db, customer.id, 'company', { companyName: 'Padaria Sol', taxId: '123' }), { status: 400 });
});

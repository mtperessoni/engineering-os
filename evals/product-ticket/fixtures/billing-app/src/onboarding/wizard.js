// New-customer onboarding: three steps in a fixed order; a customer resumes at the first step not completed.
export const ONBOARDING_STEPS = Object.freeze(['company', 'billing-contact', 'payment-method']);

const validators = {
  company: (data) =>
    data.companyName && /^\d{14}$/.test(data.taxId ?? '') ? null : 'companyName and a 14-digit taxId are required',
  'billing-contact': (data) => (/^[^@\s]+@[^@\s]+$/.test(data.email ?? '') ? null : 'a valid billing email is required'),
  'payment-method': (data) => (['card', 'pix'].includes(data.method) ? null : 'method must be card or pix'),
};

function fail(status, message) {
  return Object.assign(new Error(message), { status });
}

export function startOnboarding(db, { email } = {}) {
  if (!email) throw fail(400, 'email is required');
  const id = db.nextId();
  const customer = { id, email, profile: {}, onboarding: { completed: [], done: false } };
  db.customers.set(id, customer);
  return customer;
}

export function currentStep(customer) {
  return ONBOARDING_STEPS.find((step) => !customer.onboarding.completed.includes(step)) ?? null;
}

export function submitStep(db, customerId, step, data = {}) {
  const customer = db.customers.get(customerId);
  if (!customer) throw fail(404, `customer ${customerId} not found`);
  const expected = currentStep(customer);
  if (expected === null) throw fail(409, 'onboarding is already complete');
  if (step !== expected) throw fail(409, `expected step ${expected}, got ${step}`);
  const problem = validators[step](data);
  if (problem) throw fail(400, problem);
  customer.profile = { ...customer.profile, [step]: data };
  customer.onboarding.completed.push(step);
  customer.onboarding.done = currentStep(customer) === null;
  return { customer, next: currentStep(customer) };
}

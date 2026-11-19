import { NOTIFY_RETRY_LIMIT } from './guards.js';

export const transport = { send: () => {} };

export function notifyCustomer(refund) {
  let lastError;
  for (let attempt = 1; attempt <= NOTIFY_RETRY_LIMIT; attempt++) {
    try {
      return transport.send({ to: refund.id, status: refund.status });
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

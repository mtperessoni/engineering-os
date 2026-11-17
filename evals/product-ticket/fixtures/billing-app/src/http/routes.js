import { requireRole } from './auth.js';
import { payInvoice, listPayments, listPaymentsForInvoice } from '../payments/payment-service.js';
import { invoiceSummaryReport } from '../admin/reports.js';
import { exportPaymentsCsv } from '../admin/payments-csv.js';
import { startOnboarding, submitStep } from '../onboarding/wizard.js';

function csv(filename, body) {
  return {
    status: 200,
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${filename}"`,
    },
    body,
  };
}

export const routes = [
  {
    method: 'POST',
    path: '/invoices/:id/pay',
    role: 'customer',
    handler: (db, req) => ({ status: 201, body: payInvoice(db, req.params.id, req.body) }),
  },
  {
    method: 'GET',
    path: '/invoices/:id/payments',
    role: 'customer',
    handler: (db, req) => ({ status: 200, body: listPaymentsForInvoice(db, req.params.id) }),
  },
  {
    method: 'GET',
    path: '/admin/reports/summary',
    role: 'admin',
    handler: (db, req) => ({ status: 200, body: invoiceSummaryReport(db, req.query) }),
  },
  {
    method: 'GET',
    path: '/admin/payments.csv',
    role: 'admin',
    handler: (db, req) => csv('payments.csv', exportPaymentsCsv(listPayments(db, req.query))),
  },
  {
    method: 'POST',
    path: '/onboarding',
    role: 'customer',
    handler: (db, req) => ({ status: 201, body: startOnboarding(db, req.body) }),
  },
  {
    method: 'POST',
    path: '/onboarding/:customerId/steps/:step',
    role: 'customer',
    handler: (db, req) => ({ status: 200, body: submitStep(db, req.params.customerId, req.params.step, req.body) }),
  },
];

export function matchRoute(method, url) {
  const [pathname, search = ''] = url.split('?');
  const got = pathname.split('/');
  for (const route of routes) {
    if (route.method !== method) continue;
    const want = route.path.split('/');
    if (want.length !== got.length) continue;
    const params = {};
    const ok = want.every((part, i) => {
      if (part.startsWith(':')) {
        params[part.slice(1)] = decodeURIComponent(got[i]);
        return true;
      }
      return part === got[i];
    });
    if (ok) return { route, params, query: Object.fromEntries(new URLSearchParams(search)) };
  }
  return null;
}

export function dispatch(db, { method, url, user, body = {} }) {
  const match = matchRoute(method, url);
  if (!match) return { status: 404, body: { error: 'not found' } };
  try {
    requireRole(user, match.route.role);
    return match.route.handler(db, { params: match.params, query: match.query, body, user });
  } catch (err) {
    return { status: err.status ?? 500, body: { error: err.message } };
  }
}

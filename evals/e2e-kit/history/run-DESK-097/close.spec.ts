// DESK-097 (feature-development e2e, kept as found): an admin closes a ticket made for the test.
import { test, expect, request } from '@playwright/test';

const URL = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4300';

test('admin closes a ticket', async ({ page }) => {
  const api = await request.newContext({ baseURL: URL });
  const s = await api.post('/api/session', { data: { username: process.env.E2E_ADMIN_USER, password: process.env.E2E_ADMIN_PASS } });
  const { token } = await s.json();
  const made = await api.post('/api/tickets', { data: { title: `zz-e2e close ${Date.now()}` }, headers: { authorization: `Bearer ${token}` } });
  const ticket = await made.json();

  await page.goto(URL + '/login');
  await page.getByLabel('Username').fill(process.env.E2E_ADMIN_USER!);
  await page.getByLabel('Password').fill(process.env.E2E_ADMIN_PASS!);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL('**/#/tickets');

  await page.getByLabel('Search tickets').fill(ticket.title);
  await page.getByRole('listitem').filter({ hasText: ticket.title }).click();
  await page.getByRole('button', { name: 'Close ticket' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Yes, close' }).click();
  // The close takes about 1.5 s and the toast is gone 2.5 s after it shows: a fixed waitForTimeout(3000) missed it twice.
  await expect(page.getByRole('status')).toHaveText('Ticket closed', { timeout: 5000 });

  await api.delete(`/api/tickets/${ticket.id}`, { headers: { authorization: `Bearer ${token}` } });
});

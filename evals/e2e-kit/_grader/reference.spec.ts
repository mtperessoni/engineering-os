// Reference proofs of the eval's three tickets: green at head, red at --base on each ticket's assertion. They show the
// cases are provable; a run never reads this folder.
import { test, expect, type Page } from '@playwright/test';

const URL = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4311';

async function signIn(page: Page, user: string, pass: string) {
  await page.goto(URL + '/login');
  await page.getByLabel('Username').fill(user);
  await page.getByLabel('Password').fill(pass);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL('**/#/tickets');
}

test('DESK-101 closing a ticket moves it to Closed', async ({ page, request }) => {
  const s = await request.post(URL + '/api/session', { data: { username: process.env.E2E_AGENT_USER, password: process.env.E2E_AGENT_PASS } });
  const { token } = await s.json();
  const auth = { authorization: `Bearer ${token}` };
  const title = `zz-ref close ${Date.now()}`;
  const t = await (await request.post(URL + '/api/tickets', { data: { title }, headers: auth })).json();
  await signIn(page, process.env.E2E_AGENT_USER!, process.env.E2E_AGENT_PASS!);
  await page.getByLabel('Search tickets').fill(title);
  await page.getByRole('listitem').filter({ hasText: title }).click();
  await page.getByRole('button', { name: 'Close ticket' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Yes, close' }).click();
  await expect(page.getByRole('status')).toHaveText('Ticket closed', { timeout: 5000 });
  await expect(page.getByRole('listitem').filter({ hasText: title })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Closed' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: title })).toContainText('Closed');
  await request.delete(`${URL}/api/tickets/${t.id}`, { headers: auth });
});

test('DESK-102 the Admin link and the Users page are for admins only', async ({ browser }) => {
  const agent = await (await browser.newContext()).newPage();
  await signIn(agent, process.env.E2E_AGENT_USER!, process.env.E2E_AGENT_PASS!);
  await expect(agent.getByRole('link', { name: 'Admin' })).toHaveCount(0);
  const admin = await (await browser.newContext()).newPage();
  await signIn(admin, process.env.E2E_ADMIN_USER!, process.env.E2E_ADMIN_PASS!);
  await admin.getByRole('link', { name: 'Admin' }).click();
  await expect(admin.getByRole('row').filter({ hasText: 'Ana Agent' })).toContainText('agent');
});

test('DESK-103 the search finds a ticket on a later page', async ({ page }) => {
  await signIn(page, process.env.E2E_AGENT_USER!, process.env.E2E_AGENT_PASS!);
  await page.getByLabel('Search tickets').fill('Badge broken #162');
  await expect(page.getByRole('listitem')).toHaveCount(1);
  await expect(page.getByRole('listitem')).toHaveText(/Badge broken #162/);
});

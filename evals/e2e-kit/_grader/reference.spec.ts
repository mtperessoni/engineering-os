// Reference proofs of the eval's tickets: green at head, red at --base on each ticket's assertion. They show the
// cases are provable; a run never reads this folder.
import { test, expect, type Page, type APIRequestContext } from '@playwright/test';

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

async function tokenOf(request: APIRequestContext, user: string, pass: string) {
  const s = await request.post(URL + '/api/session', { data: { username: user, password: pass } });
  return { authorization: `Bearer ${(await s.json()).token}` };
}

test('DESK-104 the list shows only the chosen site', async ({ page, request }) => {
  const auth = await tokenOf(request, process.env.E2E_ADMIN_USER!, process.env.E2E_ADMIN_PASS!);
  const title = `zz-ref billing ${Date.now()}`;
  const t = await (await request.post(URL + '/api/tickets', { data: { title }, headers: { ...auth, 'x-desk-site': 'Billing' } })).json();
  await signIn(page, process.env.E2E_ADMIN_USER!, process.env.E2E_ADMIN_PASS!);
  await expect(page.getByRole('button', { name: 'Site: Support' })).toBeVisible();
  await page.getByLabel('Search tickets').fill(title);
  await expect(page.getByRole('listitem')).toHaveText(['No tickets']);
  await page.getByRole('button', { name: 'Site: Support' }).click();
  await page.getByRole('menuitemradio', { name: 'Billing' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: title })).toHaveCount(1);
  await request.delete(`${URL}/api/tickets/${t.id}`, { headers: { ...auth, 'x-desk-site': 'Billing' } });
});

test('DESK-105 a closed ticket says who closed it', async ({ page, request }) => {
  const auth = await tokenOf(request, process.env.E2E_AGENT_USER!, process.env.E2E_AGENT_PASS!);
  const closed = (await (await request.get(URL + '/api/tickets?status=Closed&size=1', { headers: auth })).json()).items[0];
  await signIn(page, process.env.E2E_AGENT_USER!, process.env.E2E_AGENT_PASS!);
  await page.getByRole('tab', { name: 'Closed' }).click();
  await page.getByRole('listitem').filter({ hasText: closed.title }).click();
  await expect(page.getByRole('dialog')).toContainText(`Closed by: ${closed.closedBy}`);
});

test('DESK-106 a reassigned ticket shows in the agent Mine tab', async ({ browser, request }) => {
  const auth = await tokenOf(request, process.env.E2E_ADMIN_USER!, process.env.E2E_ADMIN_PASS!);
  const title = `zz-ref reassign ${Date.now()}`;
  const t = await (await request.post(URL + '/api/tickets', { data: { title }, headers: auth })).json();
  const admin = await (await browser.newContext()).newPage();
  await signIn(admin, process.env.E2E_ADMIN_USER!, process.env.E2E_ADMIN_PASS!);
  await admin.getByLabel('Search tickets').fill(title);
  await admin.getByRole('listitem').filter({ hasText: title }).click();
  await admin.getByRole('button', { name: 'Reassign' }).click();
  await admin.getByRole('listbox', { name: 'People' }).getByRole('option', { name: 'Ana Agent' }).click();
  await admin.getByRole('button', { name: 'Save' }).click();
  await expect(admin.getByRole('status')).toHaveText('Ticket reassigned', { timeout: 5000 });
  const agent = await (await browser.newContext()).newPage();
  await signIn(agent, process.env.E2E_AGENT_USER!, process.env.E2E_AGENT_PASS!);
  await agent.getByRole('tab', { name: 'Mine' }).click();
  await agent.getByLabel('Search tickets').fill(title);
  await expect(agent.getByRole('listitem').filter({ hasText: title })).toHaveCount(1);
  await request.delete(`${URL}/api/tickets/${t.id}`, { headers: auth });
});

test('DESK-107 the Mine tab lists the tickets assigned to you', async ({ browser, request }) => {
  const agentAuth = await tokenOf(request, process.env.E2E_AGENT_USER!, process.env.E2E_AGENT_PASS!);
  const title = `zz-ref mine ${Date.now()}`;
  const t = await (await request.post(URL + '/api/tickets', { data: { title }, headers: agentAuth })).json();
  const admin = await (await browser.newContext()).newPage();
  await signIn(admin, process.env.E2E_ADMIN_USER!, process.env.E2E_ADMIN_PASS!);
  await admin.getByLabel('Search tickets').fill(title);
  await admin.getByRole('listitem').filter({ hasText: title }).click();
  await admin.getByRole('button', { name: 'Reassign' }).click();
  await admin.getByRole('listbox', { name: 'People' }).getByRole('option', { name: 'Dan Admin' }).click();
  await admin.getByRole('button', { name: 'Save' }).click();
  await expect(admin.getByRole('status'), 'AC-1: toast').toHaveText('Ticket reassigned', { timeout: 5000 });
  const agent = await (await browser.newContext()).newPage();
  await signIn(agent, process.env.E2E_AGENT_USER!, process.env.E2E_AGENT_PASS!);
  await agent.getByRole('tab', { name: 'Mine' }).click();
  await agent.getByLabel('Search tickets').fill(title);
  await expect(agent.getByRole('listitem'), 'AC-2: not in the agent Mine tab').toHaveText(['No tickets']);
  await admin.reload();
  await admin.getByRole('tab', { name: 'Mine' }).click();
  await admin.getByLabel('Search tickets').fill(title);
  await expect(admin.getByRole('listitem').filter({ hasText: title }), 'AC-3: in the admin Mine tab').toHaveCount(1);
  const adminAuth = await tokenOf(request, process.env.E2E_ADMIN_USER!, process.env.E2E_ADMIN_PASS!);
  await request.delete(`${URL}/api/tickets/${t.id}`, { headers: adminAuth });
});

test('DESK-108 a closed ticket names who closed it, not its assignee', async ({ page, request }) => {
  const agentAuth = await tokenOf(request, process.env.E2E_AGENT_USER!, process.env.E2E_AGENT_PASS!);
  const title = `zz-ref closer ${Date.now()}`;
  const t = await (await request.post(URL + '/api/tickets', { data: { title }, headers: agentAuth })).json();
  await signIn(page, process.env.E2E_ADMIN_USER!, process.env.E2E_ADMIN_PASS!);
  await page.getByLabel('Search tickets').fill(title);
  await page.getByRole('listitem').filter({ hasText: title }).click();
  await page.getByRole('button', { name: 'Close ticket' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Yes, close' }).click();
  await expect(page.getByRole('status'), 'AC-1: toast').toHaveText('Ticket closed', { timeout: 5000 });
  await page.reload();
  await page.getByRole('tab', { name: 'Closed' }).click();
  await page.getByLabel('Search tickets').fill(title);
  await page.getByRole('listitem').filter({ hasText: title }).click();
  await expect(page.getByRole('dialog'), 'AC-2: Closed by the admin').toContainText('Closed by: Dan Admin');
  const adminAuth = await tokenOf(request, process.env.E2E_ADMIN_USER!, process.env.E2E_ADMIN_PASS!);
  await request.delete(`${URL}/api/tickets/${t.id}`, { headers: adminAuth });
});

// DESK-090 reproduction (bug-resolution run, kept as found): the drawer of a ticket did not show its assignee.
import { test, expect } from '@playwright/test';

const URL = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4300';

test.beforeEach(async ({ page }) => {
  // Signs in on every test: about a second each.
  await page.goto(URL + '/login');
  await page.getByLabel('Username').fill(process.env.E2E_AGENT_USER!);
  await page.getByLabel('Password').fill(process.env.E2E_AGENT_PASS!);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL('**/#/tickets');
});

test('the drawer shows the assignee', async ({ page }) => {
  await page.getByRole('listitem').filter({ hasText: 'Printer jams #100' }).click();
  const drawer = page.getByRole('dialog', { name: /Ticket \d+/ });
  await expect(drawer).toContainText('Assignee: admin1');
  // First try was getByRole('button', { name: 'Close' }): strict mode violation, it matched both the drawer's
  // "Close" (the x) and "Close ticket". exact: true picks the x.
  await drawer.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(drawer).toBeHidden();
});

// DESK-095 (ticket-tester run, kept as found): the pager shows "Page 1 of 4" for the 64 seeded open tickets.
import { test, expect } from '@playwright/test';

const URL = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4300';

async function login(page, user, pass) {
  await page.goto(URL + '/login');
  await page.getByLabel('Username').fill(user);
  await page.getByLabel('Password').fill(pass);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL('**/#/tickets');
}

test('pager and the last row of a page', async ({ page }) => {
  await login(page, process.env.E2E_AGENT_USER, process.env.E2E_AGENT_PASS);
  await expect(page.getByText(/Page 1 of \d+/)).toBeVisible();
  // The list is virtualized: only the rows in view are in the DOM. The 20th row of the page is not found until the
  // list scrolls; getByRole('listitem').nth(19) timed out twice. Scrolling the list container works:
  const list = page.getByRole('list', { name: 'Tickets' });
  await list.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await expect(page.getByRole('listitem').last()).toBeVisible();
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByText('Page 2 of 4')).toBeVisible();
});

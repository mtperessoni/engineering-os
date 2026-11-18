import { test, expect } from '@playwright/test';

test('the monthly CSV export keeps its Total row', async ({ page }) => {
  await page.goto(process.env.E2E_BASE_URL + '/reports');
  await page.getByRole('link', { name: 'Monthly' }).click();
  const wait = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV' }).click();
  const csv = await (await wait).path();
  expect(require('node:fs').readFileSync(csv, 'utf8')).toContain('Total');
});

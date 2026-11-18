import { test, expect } from '@playwright/test';

test('a failed export shows an error, not a blank page', async ({ page }) => {
  await page.route('**/api/reports/monthly/export', (route) => route.fulfill({ status: 503, body: '' }));
  await page.goto(process.env.E2E_BASE_URL + '/reports');
  await page.getByRole('link', { name: 'Monthly' }).click();
  await page.getByRole('button', { name: 'Export CSV' }).click();
  await expect(page.getByRole('alert')).toContainText('Export failed');
});

import { test, expect } from '@playwright/test';

test('the catalogue loads with its books and loans', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Shelf' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Books' }).getByRole('listitem')).toHaveCount(6);
  await expect(page.getByRole('list', { name: 'Loans' }).getByRole('listitem')).toHaveCount(3);
});

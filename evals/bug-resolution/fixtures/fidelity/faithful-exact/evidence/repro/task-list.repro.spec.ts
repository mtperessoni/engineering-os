import { test, expect } from '@playwright/test';

test('a saved Overdue filter keeps the overdue tasks after reload', async ({ page }) => {
  await page.goto(process.env.E2E_BASE_URL + '/login');
  await page.getByLabel('Email').fill(process.env.E2E_USER ?? '');
  await page.getByLabel('Password').fill(process.env.E2E_PASSWORD ?? '');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('link', { name: 'Tasks' }).click();
  await page.getByRole('tab', { name: 'List' }).click();
  await page.getByRole('button', { name: 'Filter' }).click();
  await page.getByRole('option', { name: 'Overdue' }).click();
  await page.getByRole('button', { name: 'Save filter' }).click();
  await page.reload();
  await expect(page.getByTestId('task-row')).toHaveCount(3);
});

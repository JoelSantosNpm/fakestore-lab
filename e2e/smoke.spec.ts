import { expect, test } from '@playwright/test';

test('la aplicación arranca', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'FakeStore Labs' })).toBeVisible();
});

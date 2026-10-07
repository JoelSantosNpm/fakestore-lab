import { expect, test } from '@playwright/test';
import { mockCatalog } from './catalog-mock';

test.beforeEach(async ({ page }) => {
  await mockCatalog(page);
});

test('la aplicación arranca y el panel de DevTools cambia una flag', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('link', { name: /FakeStore Labs/ })).toBeVisible();

  await page.getByRole('button', { name: 'Abrir DevTools' }).click();
  const express = page.getByRole('switch', { name: 'Checkout express' });
  await express.click();
  await expect(express).toBeChecked();

  await page.getByRole('tab', { name: 'Analytics' }).click();
  await expect(page.getByRole('button', { name: /flag_changed/ })).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'Abrir DevTools' }).click();
  await expect(page.getByRole('switch', { name: 'Checkout express' })).toBeChecked();
});

test('una ruta desconocida muestra el 404', async ({ page }) => {
  await page.goto('/no-existe');

  await expect(page.getByRole('heading', { name: 'Página no encontrada' })).toBeVisible();
});

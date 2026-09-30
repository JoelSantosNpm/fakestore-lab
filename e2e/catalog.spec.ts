import { expect, test } from '@playwright/test';
import { mockCatalog } from './catalog-mock';

test.beforeEach(async ({ page }) => {
  await mockCatalog(page);
});

test('filtra, ordena, busca y pagina el catálogo', async ({ page }) => {
  await page.goto('/');
  const titles = page.getByRole('list', { name: 'Productos' }).getByRole('heading', { level: 2 });

  await expect(titles).toHaveCount(8);
  await expect(page.getByText('Página 1 de 3')).toBeVisible();

  await page.getByRole('button', { name: 'Joyería' }).click();
  await expect(page.getByText('5 productos')).toBeVisible();
  await expect(page).toHaveURL(/category=jewelery/);

  await page.getByRole('combobox', { name: 'Ordenar por' }).selectOption('price-desc');
  await expect(titles.first()).toHaveText('Producto 18');

  await page.getByRole('searchbox', { name: 'Buscar productos' }).fill('producto 06');
  await expect(titles).toHaveText(['Producto 06']);

  await page.reload();
  await expect(titles).toHaveText(['Producto 06']);
});

test('cambia a vista de lista y abre el detalle de un producto', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('button', { name: 'Vista en lista' }).click();
  await expect(page.getByText('Descripción del producto 1', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Producto 03' }).click();
  await expect(page).toHaveURL(/\/products\/3$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Producto 03' })).toBeVisible();

  await page.getByRole('button', { name: 'Abrir DevTools' }).click();
  await page.getByRole('tab', { name: 'Analytics' }).click();
  await expect(page.getByRole('button', { name: /product_clicked/ })).toBeVisible();
});

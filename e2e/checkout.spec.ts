import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { mockCatalog } from './catalog-mock';

const expectNoA11yViolations = async (page: Page) => {
  // Espera a que terminen las transiciones de entrada: a media opacidad axe mide un contraste falso.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  );
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`),
  ).toEqual([]);
};

const addToCart = (page: Page, title: string) =>
  page
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { name: title }) })
    .getByRole('button', { name: 'Añadir al carrito' })
    .click();

const expectEvent = async (page: Page, type: string) => {
  await page.getByRole('button', { name: 'Abrir DevTools' }).click();
  await page.getByRole('tab', { name: 'Analytics' }).click();
  await expect(page.getByRole('button', { name: new RegExp(type) }).first()).toBeVisible();
};

test.beforeEach(async ({ page }) => {
  await mockCatalog(page);
});

test('checkout tradicional: filtrar y ordenar → añadir al carrito → completar el pago', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Electrónica' }).click();
  await page.getByRole('combobox', { name: 'Ordenar por' }).selectOption('price-asc');
  await expect(
    page.getByRole('list', { name: 'Productos' }).getByRole('heading').first(),
  ).toHaveText('Producto 01');
  await expectNoA11yViolations(page);

  await addToCart(page, 'Producto 01');
  await addToCart(page, 'Producto 05');
  await addToCart(page, 'Producto 05');

  await page.getByRole('button', { name: 'Abrir carrito, 3 artículos' }).click();
  const cart = page.getByRole('dialog', { name: 'Tu carrito' });
  await expect(cart.getByRole('listitem')).toHaveCount(2);
  await expect(cart.getByText('$110.00')).toHaveCount(2); // subtotal y total: envío gratis
  await expectNoA11yViolations(page);

  await cart.getByRole('button', { name: 'Finalizar compra' }).click();
  await expect(page).toHaveURL(/\/checkout$/);
  await expect(page.getByRole('heading', { name: 'Finalizar compra' })).toBeVisible();

  await page.getByRole('button', { name: 'Confirmar compra' }).click();
  await expect(page.getByText('Introduce un email válido')).toBeVisible();
  await expectNoA11yViolations(page);

  await page.getByLabel('Nombre').fill('Ada Lovelace');
  await page.getByLabel('Email').fill('ada@example.com');
  await page.getByLabel('Dirección').fill('Calle Mayor 1');
  await page.getByLabel('Ciudad').fill('Madrid');
  await page.getByLabel('Código postal').fill('28013');
  await page.getByLabel('Número de tarjeta').fill('4242 4242 4242 4242');
  await page.getByLabel('Caducidad').fill('12/99');
  await page.getByLabel('CVC').fill('123');
  await page.getByRole('button', { name: 'Confirmar compra' }).click();

  await expect(page.getByText('¡Compra confirmada!')).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('button', { name: 'Abrir carrito, 0 artículos' })).toBeVisible();
  await expectEvent(page, 'checkout_completed');
});

test('checkout express: con express_checkout_flow activo se paga en 1 clic desde el carrito', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Abrir DevTools' }).click();
  await page.getByRole('switch', { name: 'Checkout express' }).click();
  await page
    .getByRole('complementary', { name: 'DevTools' })
    .getByRole('button', { name: 'Cerrar DevTools' })
    .click();

  await addToCart(page, 'Producto 02');
  await page.getByRole('button', { name: 'Abrir carrito, 1 artículo' }).click();
  await page
    .getByRole('dialog', { name: 'Tu carrito' })
    .getByRole('button', { name: 'Pago express' })
    .click();

  const express = page.getByRole('dialog', { name: 'Pago express' });
  await expect(express.getByText('Visa •••• 4242')).toBeVisible();
  await expect(express.getByText('$24.99')).toBeVisible(); // 20 + 4.99 de envío
  await expectNoA11yViolations(page);

  await express.getByRole('button', { name: 'Pagar ahora' }).click();

  await expect(page.getByText('¡Compra confirmada!')).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Abrir carrito, 0 artículos' })).toBeVisible();
  await expectEvent(page, 'checkout_completed');
});

test('las tres variantes del CTA cumplen las reglas de accesibilidad, en claro y en oscuro', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('list', { name: 'Productos' })).toBeVisible();
  await page.getByRole('button', { name: 'Abrir DevTools' }).click();
  await page.getByRole('tab', { name: 'Experimentos' }).click();

  for (const theme of ['claro', 'oscuro']) {
    for (const variant of ['blue', 'green', 'violet']) {
      await page.getByRole('radio', { name: variant }).click();
      await expect(page.getByRole('button', { name: 'Añadir al carrito' }).first()).toHaveAttribute(
        'data-variant',
        variant,
      );
      await expectNoA11yViolations(page);
    }
    if (theme === 'claro')
      await page.getByRole('button', { name: 'Cambiar a modo oscuro' }).click();
  }
});

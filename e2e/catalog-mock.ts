import type { Page } from '@playwright/test';

const CATEGORIES = ['electronics', 'jewelery', "men's clothing", "women's clothing"];

/** 20 productos deterministas con el shape de fakestoreapi: los E2E no dependen de la API real. */
export const products = Array.from({ length: 20 }, (_, index) => {
  const id = index + 1;
  return {
    id,
    title: `Producto ${String(id).padStart(2, '0')}`,
    price: id * 10,
    description: `Descripción del producto ${id}`,
    category: CATEGORIES[index % CATEGORIES.length],
    image: `https://fakestoreapi.com/img/${id}.jpg`,
    rating: { rate: 3 + (id % 3) * 0.5, count: id * 10 },
  };
});

const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

export async function mockCatalog(page: Page) {
  await page.route('https://fakestoreapi.com/img/**', (route) =>
    route.fulfill({ contentType: 'image/png', body: PIXEL }),
  );
  await page.route('https://fakestoreapi.com/products', (route) =>
    route.fulfill({ json: products }),
  );
  await page.route('https://fakestoreapi.com/products/*', (route) => {
    const id = Number(new URL(route.request().url()).pathname.split('/').pop());
    return route.fulfill({ json: products.find((product) => product.id === id) ?? null });
  });
}

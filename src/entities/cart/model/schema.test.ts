import { describe, expect, it } from 'vitest';
import { CartItemSchema } from './schema';

const product = {
  id: 1,
  title: 'Backpack',
  price: 109.95,
  description: 'Your perfect pack for everyday use',
  category: "men's clothing",
  image: 'https://fakestoreapi.com/img/backpack.jpg',
  rating: { rate: 3.9, count: 120 },
};

describe('CartItemSchema', () => {
  it('acepta un producto con cantidad entera positiva', () => {
    expect(CartItemSchema.parse({ product, quantity: 2 })).toEqual({ product, quantity: 2 });
  });

  it.each([
    ['cantidad cero', { product, quantity: 0 }],
    ['cantidad negativa', { product, quantity: -1 }],
    ['cantidad decimal', { product, quantity: 1.5 }],
    ['producto inválido', { product: { ...product, id: 'uno' }, quantity: 1 }],
    ['sin producto', { quantity: 1 }],
  ])('rechaza %s', (_case, input) => {
    expect(CartItemSchema.safeParse(input).success).toBe(false);
  });
});

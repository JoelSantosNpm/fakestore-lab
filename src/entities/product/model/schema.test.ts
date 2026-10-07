import { describe, expect, it } from 'vitest';
import { ProductSchema } from './schema';

const validProduct = {
  id: 1,
  title: 'Fjallraven - Foldsack No. 1 Backpack',
  price: 109.95,
  description: 'Your perfect pack for everyday use',
  category: "men's clothing",
  image: 'https://fakestoreapi.com/img/81fPKd-2AYL._AC_SL1500_.jpg',
  rating: { rate: 3.9, count: 120 },
};

describe('ProductSchema', () => {
  it('acepta un producto con el shape de la API', () => {
    expect(ProductSchema.parse(validProduct)).toEqual(validProduct);
  });

  it.each([
    ['precio como string', { ...validProduct, price: '109.95' }],
    ['imagen que no es una URL', { ...validProduct, image: 'backpack.jpg' }],
    ['rating sin count', { ...validProduct, rating: { rate: 3.9 } }],
    ['sin título', { ...validProduct, title: undefined }],
    ['null', null],
  ])('rechaza %s', (_case, input) => {
    expect(ProductSchema.safeParse(input).success).toBe(false);
  });
});

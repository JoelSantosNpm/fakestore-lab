import { describe, expect, it } from 'vitest';
import type { CartItem } from '../model/schema';
import { getCartTotals } from './totals';

const item = (price: number, quantity: number, id = 1): CartItem => ({
  product: {
    id,
    title: `Producto ${id}`,
    price,
    description: '',
    category: 'electronics',
    image: 'https://fakestoreapi.com/img/p.jpg',
    rating: { rate: 4, count: 10 },
  },
  quantity,
});

describe('getCartTotals', () => {
  it('carrito vacío: todo a cero y sin coste de envío', () => {
    expect(getCartTotals([])).toEqual({
      itemCount: 0,
      subtotal: 0,
      shipping: 0,
      total: 0,
      remainingForFreeShipping: 50,
    });
  });

  it('por debajo del umbral cobra envío e indica cuánto falta', () => {
    expect(getCartTotals([item(10, 2), item(5.5, 1, 2)])).toEqual({
      itemCount: 3,
      subtotal: 25.5,
      shipping: 4.99,
      total: 30.49,
      remainingForFreeShipping: 24.5,
    });
  });

  it('el envío es gratis justo en el umbral', () => {
    expect(getCartTotals([item(25, 2)])).toMatchObject({
      subtotal: 50,
      shipping: 0,
      total: 50,
      remainingForFreeShipping: 0,
    });
  });

  it('no arrastra errores de coma flotante', () => {
    expect(getCartTotals([item(0.1, 3)]).subtotal).toBe(0.3);
    expect(getCartTotals([item(109.95, 3)]).total).toBe(329.85);
  });
});

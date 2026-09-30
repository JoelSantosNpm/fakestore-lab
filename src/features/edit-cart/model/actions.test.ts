import { beforeEach, describe, expect, it } from 'vitest';
import { useAnalyticsStore } from '@/entities/analytics';
import { useCartStore } from '@/entities/cart';
import { makeProduct } from '@/shared/lib/testing/products';
import { changeQuantity, removeFromCart } from './actions';

const item = { product: makeProduct({ id: 3, title: 'Anillo' }), quantity: 2 };
const other = { product: makeProduct({ id: 4 }), quantity: 1 };

const items = () => useCartStore.getState().items;
const events = () => useAnalyticsStore.getState().events;

beforeEach(() => {
  localStorage.clear();
  useCartStore.setState({ items: [item, other] });
  useAnalyticsStore.setState({ events: [] });
});

describe('edit-cart', () => {
  it('removeFromCart elimina la línea y emite remove_from_cart', () => {
    removeFromCart(item);

    expect(items()).toEqual([other]);
    expect(events()[0]).toMatchObject({
      type: 'remove_from_cart',
      payload: { productId: 3, title: 'Anillo', quantity: 2 },
    });
  });

  it('changeQuantity cambia la cantidad sin emitir eventos', () => {
    changeQuantity(item, 3);

    expect(items()[0].quantity).toBe(3);
    expect(events()).toEqual([]);
  });

  it('changeQuantity por debajo de 1 elimina la línea y lo registra', () => {
    changeQuantity(other, 0);

    expect(items()).toEqual([item]);
    expect(events().map((event) => event.type)).toEqual(['remove_from_cart']);
  });
});

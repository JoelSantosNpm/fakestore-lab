import { sileo } from 'sileo';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAnalyticsStore } from '@/entities/analytics';
import { useCartStore } from '@/entities/cart';
import { makeProduct } from '@/shared/lib/testing/products';
import { completeCheckout, startCheckout } from './complete';

vi.mock('sileo', () => ({ sileo: { success: vi.fn() } }));

const events = () => useAnalyticsStore.getState().events;

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  useAnalyticsStore.setState({ events: [] });
  useCartStore.setState({ items: [{ product: makeProduct({ price: 30 }), quantity: 2 }] });
});

describe('startCheckout', () => {
  it('emite checkout_started con el flujo y el estado del carrito', () => {
    startCheckout('express');

    expect(events()[0]).toMatchObject({
      type: 'checkout_started',
      payload: { flow: 'express', itemCount: 2, total: 60 },
    });
    expect(useCartStore.getState().items).toHaveLength(1);
  });
});

describe('completeCheckout', () => {
  it('emite checkout_completed con el total previo, vacía el carrito y muestra el toast', () => {
    completeCheckout('standard');

    expect(events()[0]).toMatchObject({
      type: 'checkout_completed',
      payload: { flow: 'standard', itemCount: 2, total: 60 },
    });
    expect(useCartStore.getState().items).toEqual([]);
    expect(sileo.success).toHaveBeenCalledExactlyOnceWith({
      title: '¡Compra confirmada!',
      description: 'Hemos recibido tu pedido de $60.00. ¡Gracias!',
    });
  });
});

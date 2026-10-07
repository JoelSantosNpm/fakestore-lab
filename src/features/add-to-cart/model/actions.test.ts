import { beforeEach, describe, expect, it } from 'vitest';
import { useAnalyticsStore } from '@/entities/analytics';
import { useCartStore } from '@/entities/cart';
import { useFeatureFlagsStore } from '@/entities/feature-flags';
import { makeProduct } from '@/shared/lib/testing/products';
import { addToCart, trackCtaExposure } from './actions';

const events = () => useAnalyticsStore.getState().events;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  useCartStore.setState({ items: [] });
  useAnalyticsStore.setState({ events: [] });
  useFeatureFlagsStore.setState({
    flags: { shipping_banner_enabled: true, express_checkout_flow: false },
    experiments: { cta_button_color: { variant: 'green', source: 'assigned' } },
  });
});

describe('addToCart', () => {
  it('añade el producto al carrito y emite add_to_cart con la variante activa', () => {
    const product = makeProduct({ id: 7, title: 'Anillo', price: 168 });

    addToCart(product);

    expect(useCartStore.getState().items).toEqual([{ product, quantity: 1 }]);
    expect(events()[0]).toMatchObject({
      type: 'add_to_cart',
      payload: { productId: 7, title: 'Anillo', price: 168 },
      activeFlags: { cta_button_color: 'green' },
    });
  });
});

describe('trackCtaExposure', () => {
  it('emite experiment_exposure una sola vez por sesión y variante', () => {
    trackCtaExposure();
    trackCtaExposure();

    expect(events()).toHaveLength(1);
    expect(events()[0]).toMatchObject({
      type: 'experiment_exposure',
      payload: { experiment: 'cta_button_color', variant: 'green', source: 'assigned' },
    });
  });

  it('vuelve a emitir si el visitante pasa a ver otra variante', () => {
    trackCtaExposure();
    useFeatureFlagsStore.getState().overrideVariant('violet');
    trackCtaExposure();
    trackCtaExposure();

    expect(events().map((event) => event.payload?.variant)).toEqual(['violet', 'green']);
  });

  it('tolera un sessionStorage corrupto', () => {
    sessionStorage.setItem('fakestore-labs:cta-exposures', '{no-json');

    trackCtaExposure();

    expect(events()).toHaveLength(1);
  });
});

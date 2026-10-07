import { describe, expect, it } from 'vitest';
import type { AnalyticsEvent, AnalyticsEventType } from '../model/schema';
import { getConversionByVariant } from './conversion';

const event = (type: AnalyticsEventType, variant: string): AnalyticsEvent => ({
  id: crypto.randomUUID(),
  type,
  timestamp: 0,
  activeFlags: { cta_button_color: variant, express_checkout_flow: false },
});

describe('getConversionByVariant', () => {
  it('sin eventos no hay variantes', () => {
    expect(getConversionByVariant([], 'cta_button_color')).toEqual({});
  });

  it('cuenta exposiciones, add_to_cart y checkouts por variante', () => {
    const events = [
      event('experiment_exposure', 'blue'),
      event('add_to_cart', 'blue'),
      event('add_to_cart', 'blue'),
      event('checkout_completed', 'blue'),
      event('experiment_exposure', 'green'),
      event('page_view', 'green'),
    ];

    expect(getConversionByVariant(events, 'cta_button_color')).toEqual({
      blue: { exposures: 1, addToCart: 2, checkouts: 1 },
      green: { exposures: 1, addToCart: 0, checkouts: 0 },
    });
  });

  it('ignora los eventos sin valor de texto para ese experimento', () => {
    expect(getConversionByVariant([event('add_to_cart', 'blue')], 'express_checkout_flow')).toEqual(
      {},
    );
  });
});

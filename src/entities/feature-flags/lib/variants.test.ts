import { describe, expect, it } from 'vitest';
import { assignVariant, getActiveFlags } from './variants';

describe('assignVariant', () => {
  it.each([
    [0, 'blue'],
    [0.33, 'blue'],
    [0.34, 'green'],
    [0.66, 'green'],
    [0.67, 'violet'],
    [0.999, 'violet'],
    [1, 'violet'],
  ])('random() = %s → %s', (random, variant) => {
    expect(assignVariant(() => random)).toBe(variant);
  });
});

describe('getActiveFlags', () => {
  it('aplana flags y variante del experimento', () => {
    expect(
      getActiveFlags({
        flags: { shipping_banner_enabled: true, express_checkout_flow: false },
        experiments: { cta_button_color: { variant: 'violet', source: 'override' } },
      }),
    ).toEqual({
      shipping_banner_enabled: true,
      express_checkout_flow: false,
      cta_button_color: 'violet',
    });
  });
});

import { describe, expect, it } from 'vitest';
import { CTAColorEnum, FeatureFlagsSchema } from './schema';

const validFlags = {
  flags: { shipping_banner_enabled: true, express_checkout_flow: false },
  experiments: { cta_button_color: { variant: 'green', source: 'assigned' } },
};

describe('FeatureFlagsSchema', () => {
  it('acepta flags y experimentos válidos', () => {
    expect(FeatureFlagsSchema.parse(validFlags)).toEqual(validFlags);
  });

  it.each([
    [
      'flag no booleana',
      { ...validFlags, flags: { ...validFlags.flags, express_checkout_flow: 'yes' } },
    ],
    ['flag ausente', { ...validFlags, flags: { shipping_banner_enabled: true } }],
    [
      'variante desconocida',
      { ...validFlags, experiments: { cta_button_color: { variant: 'red', source: 'assigned' } } },
    ],
    [
      'origen desconocido',
      { ...validFlags, experiments: { cta_button_color: { variant: 'blue', source: 'random' } } },
    ],
    ['variante sin origen', { ...validFlags, experiments: { cta_button_color: 'blue' } }],
  ])('rechaza %s', (_case, input) => {
    expect(FeatureFlagsSchema.safeParse(input).success).toBe(false);
  });
});

describe('CTAColorEnum', () => {
  it('expone las tres variantes del experimento', () => {
    expect(CTAColorEnum.options).toEqual(['blue', 'green', 'violet']);
  });
});

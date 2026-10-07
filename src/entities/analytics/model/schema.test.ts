import { describe, expect, it } from 'vitest';
import { AnalyticsEventSchema } from './schema';

const validEvent = {
  id: '3f2b8c1e-6d4a-4f7b-9c2e-1a5d8e7f6b3c',
  type: 'add_to_cart',
  timestamp: 1_790_000_000_000,
  payload: { productId: 1, price: 109.95 },
  activeFlags: { express_checkout_flow: false, cta_button_color: 'green' },
};

describe('AnalyticsEventSchema', () => {
  it('acepta un evento completo', () => {
    expect(AnalyticsEventSchema.parse(validEvent)).toEqual(validEvent);
  });

  it('acepta un evento sin payload', () => {
    expect(AnalyticsEventSchema.safeParse({ ...validEvent, payload: undefined }).success).toBe(
      true,
    );
  });

  it.each([
    ['id que no es uuid', { ...validEvent, id: 'evento-1' }],
    ['tipo desconocido', { ...validEvent, type: 'purchase' }],
    ['timestamp como fecha ISO', { ...validEvent, timestamp: '2026-09-30T12:00:00Z' }],
    ['sin activeFlags', { ...validEvent, activeFlags: undefined }],
    ['flag activa numérica', { ...validEvent, activeFlags: { cta_button_color: 3 } }],
  ])('rechaza %s', (_case, input) => {
    expect(AnalyticsEventSchema.safeParse(input).success).toBe(false);
  });
});

import { expect, it } from 'vitest';
import { formatPrice } from './format';

it.each([
  [109.95, '$109.95'],
  [22.3, '$22.30'],
  [0, '$0.00'],
  [1234.5, '$1,234.50'],
])('formatPrice(%s) → %s', (amount, formatted) => {
  expect(formatPrice(amount)).toBe(formatted);
});

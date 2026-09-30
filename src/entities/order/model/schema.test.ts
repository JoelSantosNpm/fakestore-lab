import { describe, expect, it } from 'vitest';
import { CheckoutFormSchema, isExpiryValid, passesLuhn } from './schema';

const validForm = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  address: 'Calle Mayor 1',
  city: 'Madrid',
  postalCode: '28013',
  cardNumber: '4242 4242 4242 4242',
  cardExpiry: '12/99',
  cardCvc: '123',
};

describe('CheckoutFormSchema', () => {
  it('acepta un formulario válido', () => {
    expect(CheckoutFormSchema.safeParse(validForm).success).toBe(true);
  });

  it.each([
    ['name', 'A'],
    ['email', 'ada@'],
    ['address', 'C/'],
    ['city', ''],
    ['postalCode', '1'],
    ['postalCode', '28013!'],
    ['cardNumber', '4242 4242 4242 4241'],
    ['cardNumber', '1234'],
    ['cardExpiry', '13/99'],
    ['cardExpiry', '01/20'],
    ['cardExpiry', '1299'],
    ['cardCvc', '12'],
    ['cardCvc', 'abc'],
  ])('rechaza %s = "%s" señalando ese campo', (field, value) => {
    const result = CheckoutFormSchema.safeParse({ ...validForm, [field]: value });

    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path[0])).toEqual([field]);
  });

  it('rechaza un formulario sin campos', () => {
    expect(CheckoutFormSchema.safeParse({}).success).toBe(false);
  });
});

describe('passesLuhn', () => {
  it.each(['4242424242424242', '4242 4242 4242 4242', '5555-5555-5555-4444', '378282246310005'])(
    'acepta %s',
    (card) => {
      expect(passesLuhn(card)).toBe(true);
    },
  );

  it.each(['4242424242424241', '1234', '', '4242abcd42424242'])('rechaza "%s"', (card) => {
    expect(passesLuhn(card)).toBe(false);
  });
});

describe('isExpiryValid', () => {
  const now = new Date(2026, 8, 30); // 30 de septiembre de 2026

  it.each([
    ['09/26', true],
    ['10/26', true],
    ['01/27', true],
    ['08/26', false],
    ['12/25', false],
    ['00/27', false],
    ['13/27', false],
    ['9/26', false],
    ['09/2026', false],
  ])('%s → %s', (expiry, expected) => {
    expect(isExpiryValid(expiry, now)).toBe(expected);
  });
});

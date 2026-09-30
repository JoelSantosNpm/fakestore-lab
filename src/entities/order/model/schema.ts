import { z } from 'zod';

const digitsOnly = (value: string) => value.replace(/[\s-]/g, '');

/** Algoritmo de Luhn: dígito de control de los números de tarjeta. */
export function passesLuhn(cardNumber: string) {
  const digits = digitsOnly(cardNumber);
  if (!/^\d{13,19}$/.test(digits)) return false;

  let sum = 0;
  for (let index = 0; index < digits.length; index++) {
    let digit = Number(digits[digits.length - 1 - index]);
    if (index % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}

/** `MM/AA` con un mes real y que no haya caducado: la tarjeta vale hasta el final de su mes. */
export function isExpiryValid(expiry: string, now = new Date()) {
  const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(expiry);
  if (!match) return false;

  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  return year > now.getFullYear() || (year === now.getFullYear() && month >= now.getMonth() + 1);
}

export const CheckoutFormSchema = z.object({
  name: z.string().trim().min(2, 'Introduce tu nombre completo'),
  email: z.email('Introduce un email válido'),
  address: z.string().trim().min(5, 'Introduce una dirección válida'),
  city: z.string().trim().min(2, 'Introduce tu ciudad'),
  postalCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9][A-Za-z0-9 -]{2,8}[A-Za-z0-9]$/, 'Introduce un código postal válido'),
  cardNumber: z.string().refine(passesLuhn, 'Número de tarjeta no válido'),
  cardExpiry: z
    .string()
    .trim()
    .refine((value) => isExpiryValid(value), 'Usa el formato MM/AA con una fecha no caducada'),
  cardCvc: z
    .string()
    .trim()
    .regex(/^\d{3,4}$/, 'El CVC tiene 3 o 4 dígitos'),
});
export type CheckoutForm = z.infer<typeof CheckoutFormSchema>;

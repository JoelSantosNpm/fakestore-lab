import type { CartItem } from '../model/schema';

export const FREE_SHIPPING_THRESHOLD = 50;
export const SHIPPING_COST = 4.99;

const toCents = (amount: number) => Math.round(amount * 100);

export function getCartTotals(items: CartItem[]) {
  const itemCount = items.reduce((count, item) => count + item.quantity, 0);
  const subtotalCents = items.reduce(
    (sum, item) => sum + toCents(item.product.price) * item.quantity,
    0,
  );
  const thresholdCents = toCents(FREE_SHIPPING_THRESHOLD);
  const hasFreeShipping = subtotalCents >= thresholdCents;
  const shippingCents = itemCount === 0 || hasFreeShipping ? 0 : toCents(SHIPPING_COST);

  return {
    itemCount,
    subtotal: subtotalCents / 100,
    shipping: shippingCents / 100,
    total: (subtotalCents + shippingCents) / 100,
    remainingForFreeShipping: hasFreeShipping ? 0 : (thresholdCents - subtotalCents) / 100,
  };
}

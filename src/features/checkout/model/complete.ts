import { sileo } from 'sileo';
import { useAnalyticsStore } from '@/entities/analytics';
import { getCartTotals, useCartStore } from '@/entities/cart';
import { formatPrice } from '@/shared/lib/format';

export type CheckoutFlow = 'standard' | 'express';

const cartSnapshot = () => {
  const { itemCount, total } = getCartTotals(useCartStore.getState().items);
  return { itemCount, total };
};

export function startCheckout(flow: CheckoutFlow) {
  useAnalyticsStore.getState().track('checkout_started', { flow, ...cartSnapshot() });
}

/** Cierra la compra: registra la conversión, vacía el carrito y lo celebra con un toast. */
export function completeCheckout(flow: CheckoutFlow) {
  const { itemCount, total } = cartSnapshot();

  useAnalyticsStore.getState().track('checkout_completed', { flow, itemCount, total });
  useCartStore.getState().clear();
  sileo.success({
    title: '¡Compra confirmada!',
    description: `Hemos recibido tu pedido de ${formatPrice(total)}. ¡Gracias!`,
  });
}

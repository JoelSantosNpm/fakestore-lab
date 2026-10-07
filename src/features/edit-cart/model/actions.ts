import { useAnalyticsStore } from '@/entities/analytics';
import { useCartStore, type CartItem } from '@/entities/cart';

export function removeFromCart({ product, quantity }: CartItem) {
  useCartStore.getState().removeItem(product.id);
  useAnalyticsStore
    .getState()
    .track('remove_from_cart', { productId: product.id, title: product.title, quantity });
}

/** Cambia la cantidad de una línea; bajar de 1 la elimina del carrito. */
export function changeQuantity(item: CartItem, quantity: number) {
  if (quantity < 1) removeFromCart(item);
  else useCartStore.getState().setQuantity(item.product.id, quantity);
}

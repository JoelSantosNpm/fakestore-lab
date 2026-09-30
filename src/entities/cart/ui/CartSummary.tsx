import { formatPrice } from '@/shared/lib/format';
import { getCartTotals } from '../lib/totals';
import type { CartItem } from '../model/schema';

/** Subtotal, envío y total del carrito. */
export function CartSummary({ items }: { items: CartItem[] }) {
  const { subtotal, shipping, total } = getCartTotals(items);

  return (
    <dl className="grid grid-cols-[1fr_auto] gap-y-1 text-sm">
      <dt className="text-muted-foreground">Subtotal</dt>
      <dd className="text-right tabular-nums">{formatPrice(subtotal)}</dd>
      <dt className="text-muted-foreground">Envío</dt>
      <dd className="text-right tabular-nums">
        {shipping === 0 ? 'Gratis' : formatPrice(shipping)}
      </dd>
      <dt className="text-base font-semibold">Total</dt>
      <dd className="text-right text-base font-semibold tabular-nums">{formatPrice(total)}</dd>
    </dl>
  );
}

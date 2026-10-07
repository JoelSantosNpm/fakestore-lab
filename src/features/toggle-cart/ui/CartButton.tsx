import { ShoppingBag } from 'lucide-react';
import { getCartTotals, useCartStore } from '@/entities/cart';
import { Button } from '@/shared/ui/button';
import { useCartDrawerStore } from '../model/store';

export function CartButton() {
  const itemCount = useCartStore((state) => getCartTotals(state.items).itemCount);
  const setOpen = useCartDrawerStore((state) => state.setOpen);

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={`Abrir carrito, ${itemCount} ${itemCount === 1 ? 'artículo' : 'artículos'}`}
      onClick={() => setOpen(true)}
      className="relative"
    >
      <ShoppingBag />
      {itemCount > 0 && (
        <span
          aria-hidden="true"
          className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[0.65rem] font-semibold text-primary-foreground tabular-nums"
        >
          {itemCount}
        </span>
      )}
    </Button>
  );
}

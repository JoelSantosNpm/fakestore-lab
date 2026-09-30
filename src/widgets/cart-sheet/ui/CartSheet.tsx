import { useNavigate } from 'react-router-dom';
import { useAnalyticsStore } from '@/entities/analytics';
import { CartSummary, getCartTotals, useCartStore } from '@/entities/cart';
import { useFeatureFlagsStore } from '@/entities/feature-flags';
import { CartLineControls } from '@/features/edit-cart';
import { useCartDrawerStore } from '@/features/toggle-cart';
import { formatPrice } from '@/shared/lib/format';
import { Button } from '@/shared/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/shared/ui/sheet';

export function CartSheet() {
  const isOpen = useCartDrawerStore((state) => state.isOpen);
  const setOpen = useCartDrawerStore((state) => state.setOpen);
  const items = useCartStore((state) => state.items);
  const showShippingHint = useFeatureFlagsStore((state) => state.flags.shipping_banner_enabled);
  const navigate = useNavigate();

  const { itemCount, total, remainingForFreeShipping } = getCartTotals(items);
  const isEmpty = items.length === 0;

  const startCheckout = () => {
    useAnalyticsStore.getState().track('checkout_started', { flow: 'standard', itemCount, total });
    setOpen(false);
    navigate('/checkout');
  };

  return (
    <Sheet open={isOpen} onOpenChange={setOpen}>
      <SheetContent side="right" className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Tu carrito</SheetTitle>
          <SheetDescription>
            {isEmpty
              ? 'Aún no has añadido nada.'
              : `${itemCount} ${itemCount === 1 ? 'artículo' : 'artículos'}`}
          </SheetDescription>
        </SheetHeader>

        {isEmpty ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-4 text-center">
            <p className="text-muted-foreground">Tu carrito está vacío.</p>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Seguir comprando
            </Button>
          </div>
        ) : (
          <>
            <ul aria-label="Productos en el carrito" className="flex-1 overflow-y-auto px-4">
              {items.map((item) => (
                <li
                  key={item.product.id}
                  className="flex gap-3 border-b border-border py-3 last:border-b-0"
                >
                  <img
                    src={item.product.image}
                    alt=""
                    className="size-16 shrink-0 rounded-lg bg-white object-contain p-1"
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <p className="line-clamp-2 font-medium">{item.product.title}</p>
                    <p className="text-muted-foreground tabular-nums">
                      {formatPrice(item.product.price)}
                    </p>
                    <CartLineControls item={item} />
                  </div>
                </li>
              ))}
            </ul>

            <SheetFooter className="border-t border-border">
              {showShippingHint && (
                <p role="status" className="text-xs text-muted-foreground">
                  {remainingForFreeShipping > 0
                    ? `Te faltan ${formatPrice(remainingForFreeShipping)} para el envío gratis.`
                    : '¡Tienes envío gratis!'}
                </p>
              )}
              <CartSummary items={items} />
              <Button size="lg" onClick={startCheckout}>
                Finalizar compra
              </Button>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

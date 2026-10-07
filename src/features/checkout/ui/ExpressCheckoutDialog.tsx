import { CreditCard, MapPin } from 'lucide-react';
import { CartSummary, useCartStore } from '@/entities/cart';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { completeCheckout } from '../model/complete';

type ExpressCheckoutDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCompleted: () => void;
};

/** Pago en 1 clic con dirección y tarjeta de demo "guardadas": el contraste con el checkout tradicional. */
export function ExpressCheckoutDialog({
  open,
  onOpenChange,
  onCompleted,
}: ExpressCheckoutDialogProps) {
  const items = useCartStore((state) => state.items);

  const pay = () => {
    completeCheckout('express');
    onCompleted();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Pago express</DialogTitle>
          <DialogDescription>Paga en 1 clic con tus datos guardados.</DialogDescription>
        </DialogHeader>

        <ul className="flex flex-col gap-2 rounded-lg border border-border p-3">
          <li className="flex items-center gap-2">
            <MapPin aria-hidden="true" className="size-4 text-muted-foreground" />
            Calle Mayor 1, 28013 Madrid
          </li>
          <li className="flex items-center gap-2">
            <CreditCard aria-hidden="true" className="size-4 text-muted-foreground" />
            Visa •••• 4242
          </li>
        </ul>

        <CartSummary items={items} />

        <DialogFooter>
          <Button size="lg" className="w-full" onClick={pay}>
            Pagar ahora
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

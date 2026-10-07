import { Minus, Plus, Trash2 } from 'lucide-react';
import type { CartItem } from '@/entities/cart';
import { Button } from '@/shared/ui/button';
import { changeQuantity, removeFromCart } from '../model/actions';

export function CartLineControls({ item }: { item: CartItem }) {
  const { title } = item.product;

  return (
    <div className="flex items-center gap-1">
      <Button
        variant="outline"
        size="icon-sm"
        aria-label={`Quitar una unidad de ${title}`}
        onClick={() => changeQuantity(item, item.quantity - 1)}
      >
        <Minus />
      </Button>
      <span aria-label={`Cantidad de ${title}`} className="w-6 text-center tabular-nums">
        {item.quantity}
      </span>
      <Button
        variant="outline"
        size="icon-sm"
        aria-label={`Añadir una unidad de ${title}`}
        onClick={() => changeQuantity(item, item.quantity + 1)}
      >
        <Plus />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Eliminar ${title} del carrito`}
        onClick={() => removeFromCart(item)}
        className="ml-auto text-destructive"
      >
        <Trash2 />
      </Button>
    </div>
  );
}

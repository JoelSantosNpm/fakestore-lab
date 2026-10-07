import { Link, useNavigate } from 'react-router-dom';
import { CartSummary, useCartStore } from '@/entities/cart';
import { CheckoutForm } from '@/features/checkout';
import { formatPrice } from '@/shared/lib/format';

export function CheckoutPage() {
  const items = useCartStore((state) => state.items);
  const navigate = useNavigate();

  if (items.length === 0) {
    return (
      <main className="mx-auto flex max-w-7xl flex-col items-start gap-3 px-4 py-16">
        <h1 className="text-2xl font-bold">Tu carrito está vacío</h1>
        <p className="text-muted-foreground">Añade algún producto antes de pasar por caja.</p>
        <Link to="/" className="text-primary underline underline-offset-4">
          Volver al catálogo
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold">Finalizar compra</h1>
      <div className="grid gap-8 lg:grid-cols-[1fr_24rem]">
        <CheckoutForm onCompleted={() => navigate('/')} />

        <aside
          aria-label="Resumen de compra"
          className="flex flex-col gap-4 self-start rounded-xl border border-border p-4"
        >
          <h2 className="text-lg font-semibold">Resumen de compra</h2>
          <ul className="flex flex-col gap-3">
            {items.map(({ product, quantity }) => (
              <li key={product.id} className="flex items-center gap-3 text-sm">
                <img
                  src={product.image}
                  alt=""
                  className="size-12 shrink-0 rounded-lg bg-white object-contain p-1"
                />
                <span className="line-clamp-2 flex-1">{product.title}</span>
                <span className="text-muted-foreground tabular-nums">×{quantity}</span>
                <span className="tabular-nums">{formatPrice(product.price * quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="border-t border-border pt-4">
            <CartSummary items={items} />
          </div>
        </aside>
      </div>
    </main>
  );
}

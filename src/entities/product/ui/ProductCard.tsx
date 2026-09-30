import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { formatPrice } from '@/shared/lib/format';
import { Badge } from '@/shared/ui/badge';
import type { Product } from '../model/schema';
import { Rating } from './Rating';

type ProductCardProps = {
  product: Product;
  /** CTA de la tarjeta; lo inyecta la capa superior (p. ej. "Añadir al carrito"). */
  action: ReactNode;
  /** Se llama al abrir el detalle del producto. */
  onOpen?: (product: Product) => void;
};

const productPath = (product: Product) => `/products/${product.id}`;

export function ProductCardGrid({ product, action, onOpen }: ProductCardProps) {
  return (
    <article className="flex w-full flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground transition-shadow hover:shadow-lg">
      <img
        src={product.image}
        alt=""
        loading="lazy"
        className="h-48 w-full bg-white object-contain p-4"
      />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-xs tracking-wide text-muted-foreground uppercase">{product.category}</p>
        <h2 className="line-clamp-2 font-semibold">
          <Link
            to={productPath(product)}
            onClick={() => onOpen?.(product)}
            className="hover:underline"
          >
            {product.title}
          </Link>
        </h2>
        <Rating rating={product.rating} />
        <p className="mt-auto text-2xl font-bold">{formatPrice(product.price)}</p>
        {action}
      </div>
    </article>
  );
}

export function ProductCardList({ product, action, onOpen }: ProductCardProps) {
  return (
    <article className="flex flex-col items-center gap-4 rounded-xl border border-border bg-card p-4 text-card-foreground transition-shadow hover:shadow-lg sm:flex-row">
      <img
        src={product.image}
        alt=""
        loading="lazy"
        className="h-32 w-32 flex-shrink-0 rounded-lg bg-white object-contain p-2"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <h2 className="font-bold">
          <Link
            to={productPath(product)}
            onClick={() => onOpen?.(product)}
            className="hover:underline"
          >
            {product.title}
          </Link>
        </h2>
        <Badge variant="secondary">{product.category}</Badge>
        <Rating rating={product.rating} />
        <p className="line-clamp-3 text-sm text-muted-foreground">{product.description}</p>
      </div>
      <div className="flex flex-col items-center gap-2 sm:items-end">
        <p className="text-2xl font-bold">{formatPrice(product.price)}</p>
        <p className="text-sm text-emerald-600 dark:text-emerald-400">En stock</p>
        {action}
      </div>
    </article>
  );
}

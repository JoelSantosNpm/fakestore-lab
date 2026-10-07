import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Rating, productQueries } from '@/entities/product';
import { AddToCartButton } from '@/features/add-to-cart';
import { formatPrice } from '@/shared/lib/format';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Skeleton } from '@/shared/ui/skeleton';

export function ProductPage() {
  const id = Number(useParams().id);
  const {
    data: product,
    isPending,
    isError,
    refetch,
  } = useQuery({ ...productQueries.detail(id), enabled: Number.isInteger(id) && id > 0 });

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8">
      <Link to="/" className="flex items-center gap-1 self-start text-sm hover:underline">
        <ArrowLeft aria-hidden="true" className="size-4" />
        Volver al catálogo
      </Link>

      {isError || !Number.isInteger(id) || id <= 0 ? (
        <div
          role="alert"
          className="flex flex-col items-start gap-3 rounded-xl border border-border p-6"
        >
          <h1 className="text-xl font-bold">No se ha podido cargar el producto</h1>
          <p className="text-sm text-muted-foreground">
            Puede que no exista o que la API no esté disponible.
          </p>
          {isError && <Button onClick={() => refetch()}>Reintentar</Button>}
        </div>
      ) : isPending ? (
        <div role="status" aria-label="Cargando producto" className="grid gap-8 md:grid-cols-2">
          <Skeleton className="h-96 rounded-xl" />
          <Skeleton className="h-96 rounded-xl" />
        </div>
      ) : (
        <article className="grid gap-8 md:grid-cols-2">
          <img
            src={product.image}
            alt={product.title}
            className="h-96 w-full rounded-xl border border-border bg-white object-contain p-8"
          />
          <div className="flex flex-col items-start gap-4">
            <Badge variant="secondary">{product.category}</Badge>
            <h1 className="text-2xl font-bold">{product.title}</h1>
            <Rating rating={product.rating} />
            <p className="text-3xl font-bold">{formatPrice(product.price)}</p>
            <p className="text-muted-foreground">{product.description}</p>
            <AddToCartButton product={product} />
          </div>
        </article>
      )}
    </main>
  );
}

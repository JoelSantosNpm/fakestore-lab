import { useQuery } from '@tanstack/react-query';
import { useAnalyticsStore } from '@/entities/analytics';
import { ProductCardGrid, ProductCardList, productQueries, type Product } from '@/entities/product';
import { AddToCartButton } from '@/features/add-to-cart';
import {
  DEFAULT_CATALOG_PARAMS,
  Pagination,
  applyCatalogParams,
  useCatalogParams,
  useViewStore,
} from '@/features/catalog-filters';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Skeleton } from '@/shared/ui/skeleton';

const GRID_CLASSES = 'grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4';
const LIST_CLASSES = 'flex flex-col gap-4';
const SKELETONS = Array.from({ length: 8 }, (_, index) => index);

const trackProductClicked = (product: Product) =>
  useAnalyticsStore
    .getState()
    .track('product_clicked', { productId: product.id, title: product.title });

export function ProductGrid() {
  const {
    data: products,
    isPending,
    isError,
    refetch,
    isRefetching,
  } = useQuery(productQueries.all());
  const [params, setParams] = useCatalogParams();
  const viewMode = useViewStore((state) => state.viewMode);
  const isGrid = viewMode === 'grid';

  if (isPending) {
    return (
      <div
        role="status"
        aria-label="Cargando productos"
        className={isGrid ? GRID_CLASSES : LIST_CLASSES}
      >
        {SKELETONS.map((index) => (
          <Skeleton key={index} className={isGrid ? 'h-96 rounded-xl' : 'h-40 rounded-xl'} />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="flex flex-col items-start gap-3 rounded-xl border border-border p-6"
      >
        <p className="font-medium">No se ha podido cargar el catálogo.</p>
        <p className="text-sm text-muted-foreground">
          Puede que la API no esté disponible. Inténtalo de nuevo en unos segundos.
        </p>
        <Button onClick={() => refetch()} disabled={isRefetching}>
          {isRefetching ? 'Reintentando…' : 'Reintentar'}
        </Button>
      </div>
    );
  }

  const { items, total, page, pageCount } = applyCatalogParams(products, params);

  if (total === 0) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-xl border border-border p-6">
        <p className="font-medium">No hay productos que coincidan con tu búsqueda.</p>
        <Button variant="outline" onClick={() => setParams(DEFAULT_CATALOG_PARAMS)}>
          Limpiar filtros
        </Button>
      </div>
    );
  }

  const Card = isGrid ? ProductCardGrid : ProductCardList;

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {total} {total === 1 ? 'producto' : 'productos'}
      </p>
      <ul aria-label="Productos" className={isGrid ? GRID_CLASSES : LIST_CLASSES}>
        {items.map((product) => (
          <li key={product.id} className={cn(isGrid && 'flex')}>
            <Card
              product={product}
              onOpen={trackProductClicked}
              action={<AddToCartButton product={product} className={cn(isGrid && 'w-full')} />}
            />
          </li>
        ))}
      </ul>
      <Pagination page={page} pageCount={pageCount} />
    </div>
  );
}

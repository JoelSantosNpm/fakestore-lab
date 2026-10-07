import { CatalogControls } from '@/features/catalog-filters';
import { ProductGrid } from '@/widgets/product-grid';

export function CatalogPage() {
  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8">
      <h1 className="text-2xl font-bold">Catálogo</h1>
      <CatalogControls />
      <ProductGrid />
    </main>
  );
}

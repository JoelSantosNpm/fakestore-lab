import type { Product } from '@/entities/product';
import type { CatalogParams } from '../model/params';

const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

const comparators: Record<CatalogParams['sort'], ((a: Product, b: Product) => number) | null> = {
  featured: null,
  'price-asc': (a, b) => a.price - b.price,
  'price-desc': (a, b) => b.price - a.price,
  rating: (a, b) => b.rating.rate - a.rating.rate || b.rating.count - a.rating.count,
};

/** Filtra, ordena y pagina el catálogo. La página pedida se acota a las que existen. */
export function applyCatalogParams(products: Product[], params: CatalogParams) {
  const query = normalize(params.q);
  const filtered = products.filter(
    (product) =>
      (params.category === 'all' || product.category === params.category) &&
      (query === '' || normalize(product.title).includes(query)),
  );

  const comparator = comparators[params.sort];
  const sorted = comparator ? filtered.toSorted(comparator) : filtered;

  const perPage = params.perPage === 'all' ? Math.max(sorted.length, 1) : Number(params.perPage);
  const pageCount = Math.max(Math.ceil(sorted.length / perPage), 1);
  const page = Math.min(params.page, pageCount);

  return {
    items: sorted.slice((page - 1) * perPage, page * perPage),
    total: sorted.length,
    page,
    pageCount,
  };
}

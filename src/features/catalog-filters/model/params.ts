import { z } from 'zod';

export const CATEGORIES = [
  { value: 'all', label: 'Todas' },
  { value: 'electronics', label: 'Electrónica' },
  { value: 'jewelery', label: 'Joyería' },
  { value: "men's clothing", label: 'Ropa de hombre' },
  { value: "women's clothing", label: 'Ropa de mujer' },
] as const;

export const SORT_OPTIONS = [
  { value: 'featured', label: 'Destacados' },
  { value: 'price-asc', label: 'Precio: Menor a Mayor' },
  { value: 'price-desc', label: 'Precio: Mayor a Menor' },
  { value: 'rating', label: 'Mejor Valorados' },
] as const;

export const PER_PAGE_OPTIONS = [
  { value: '8', label: '8 por página' },
  { value: '12', label: '12 por página' },
  { value: 'all', label: 'Todos' },
] as const;

const values = <Option extends { value: string }>(options: readonly Option[]) =>
  options.map((option) => option.value) as [Option['value'], ...Option['value'][]];

export const CatalogParamsSchema = z.object({
  q: z.string().trim().catch(''),
  category: z.enum(values(CATEGORIES)).catch('all'),
  sort: z.enum(values(SORT_OPTIONS)).catch('featured'),
  perPage: z.enum(values(PER_PAGE_OPTIONS)).catch('8'),
  page: z.coerce.number().int().min(1).catch(1),
});
export type CatalogParams = z.infer<typeof CatalogParamsSchema>;

export const DEFAULT_CATALOG_PARAMS: CatalogParams = CatalogParamsSchema.parse({});

/** Lee los filtros de la URL; lo ausente o inválido cae a su valor por defecto. */
export function parseCatalogParams(searchParams: URLSearchParams): CatalogParams {
  return CatalogParamsSchema.parse({
    q: searchParams.get('q') ?? undefined,
    category: searchParams.get('category') ?? undefined,
    sort: searchParams.get('sort') ?? undefined,
    perPage: searchParams.get('perPage') ?? undefined,
    page: searchParams.get('page') ?? undefined,
  });
}

/** Aplica un cambio de filtros sobre la URL: los valores por defecto no se escriben y cambiar un filtro vuelve a la página 1. */
export function patchCatalogParams(
  searchParams: URLSearchParams,
  patch: Partial<CatalogParams>,
): URLSearchParams {
  const next = {
    ...parseCatalogParams(searchParams),
    ...('page' in patch ? {} : { page: 1 }),
    ...patch,
  };
  const result = new URLSearchParams(searchParams);

  for (const key of Object.keys(DEFAULT_CATALOG_PARAMS) as (keyof CatalogParams)[]) {
    if (next[key] === DEFAULT_CATALOG_PARAMS[key]) result.delete(key);
    else result.set(key, String(next[key]));
  }
  return result;
}

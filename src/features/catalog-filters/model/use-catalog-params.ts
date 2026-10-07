import { useSearchParams } from 'react-router-dom';
import { parseCatalogParams, patchCatalogParams, type CatalogParams } from './params';

/** Filtros del catálogo leídos de la URL y un setter que los escribe en ella. */
export function useCatalogParams() {
  const [searchParams, setSearchParams] = useSearchParams();

  const setParams = (patch: Partial<CatalogParams>) =>
    setSearchParams((current) => patchCatalogParams(current, patch));

  return [parseCatalogParams(searchParams), setParams] as const;
}

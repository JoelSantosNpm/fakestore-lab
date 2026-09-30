import { describe, expect, it } from 'vitest';
import { makeProduct } from '@/shared/lib/testing/products';
import { DEFAULT_CATALOG_PARAMS, type CatalogParams } from '../model/params';
import { applyCatalogParams } from './apply';

const products = [
  makeProduct({ id: 1, title: 'Mochila Fjällräven', price: 110, category: "men's clothing" }),
  makeProduct({ id: 2, title: 'Camiseta slim', price: 22, rating: { rate: 4.1, count: 259 } }),
  makeProduct({ id: 3, title: 'Pulsera de oro', price: 695, category: 'jewelery' }),
  makeProduct({ id: 4, title: 'Disco SSD 1TB', price: 109, rating: { rate: 4.8, count: 400 } }),
  makeProduct({ id: 5, title: 'Monitor curvo', price: 999, rating: { rate: 4.8, count: 140 } }),
];

const apply = (params: Partial<CatalogParams> = {}) =>
  applyCatalogParams(products, { ...DEFAULT_CATALOG_PARAMS, ...params });
const ids = (params: Partial<CatalogParams> = {}) => apply(params).items.map((item) => item.id);

describe('applyCatalogParams', () => {
  it('por defecto conserva el orden de la API', () => {
    expect(ids()).toEqual([1, 2, 3, 4, 5]);
  });

  it('filtra por categoría', () => {
    expect(ids({ category: 'jewelery' })).toEqual([3]);
  });

  it('busca por título sin distinguir mayúsculas ni acentos', () => {
    expect(ids({ q: 'FJALLRAVEN' })).toEqual([1]);
    expect(ids({ q: 'o' })).toEqual([1, 3, 4, 5]);
  });

  it('combina búsqueda y categoría', () => {
    expect(ids({ q: 'o', category: 'electronics' })).toEqual([4, 5]);
  });

  it.each([
    ['price-asc', [2, 4, 1, 3, 5]],
    ['price-desc', [5, 3, 1, 4, 2]],
    ['rating', [4, 5, 2, 1, 3]],
  ] as const)('ordena por %s', (sort, expected) => {
    expect(ids({ sort })).toEqual(expected);
  });

  it('pagina y acota la página a las que existen', () => {
    const big = Array.from({ length: 20 }, (_, index) => makeProduct({ id: index + 1 }));
    const page = (params: Partial<CatalogParams>) =>
      applyCatalogParams(big, { ...DEFAULT_CATALOG_PARAMS, ...params });

    expect(page({ perPage: '8', page: 3 })).toMatchObject({ total: 20, page: 3, pageCount: 3 });
    expect(page({ perPage: '8', page: 3 }).items.map((item) => item.id)).toEqual([17, 18, 19, 20]);
    expect(page({ perPage: '12', page: 9 })).toMatchObject({ page: 2, pageCount: 2 });
    expect(page({ perPage: 'all' })).toMatchObject({ page: 1, pageCount: 1 });
    expect(page({ perPage: 'all' }).items).toHaveLength(20);
  });

  it('sin resultados devuelve una única página vacía', () => {
    expect(apply({ q: 'no existe' })).toEqual({ items: [], total: 0, page: 1, pageCount: 1 });
  });
});

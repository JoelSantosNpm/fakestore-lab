import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG_PARAMS, parseCatalogParams, patchCatalogParams } from './params';

const parse = (query: string) => parseCatalogParams(new URLSearchParams(query));
const patch = (query: string, change: Parameters<typeof patchCatalogParams>[1]) =>
  patchCatalogParams(new URLSearchParams(query), change).toString();

describe('parseCatalogParams', () => {
  it('sin parámetros devuelve los valores por defecto', () => {
    expect(parse('')).toEqual({ q: '', category: 'all', sort: 'featured', perPage: '8', page: 1 });
    expect(parse('')).toEqual(DEFAULT_CATALOG_PARAMS);
  });

  it('lee los parámetros válidos', () => {
    expect(parse('q=+shirt+&category=jewelery&sort=price-desc&perPage=all&page=3')).toEqual({
      q: 'shirt',
      category: 'jewelery',
      sort: 'price-desc',
      perPage: 'all',
      page: 3,
    });
  });

  it.each([
    ['category=toys', { category: 'all' }],
    ['sort=random', { sort: 'featured' }],
    ['perPage=500', { perPage: '8' }],
    ['page=0', { page: 1 }],
    ['page=-2', { page: 1 }],
    ['page=abc', { page: 1 }],
    ['page=1.5', { page: 1 }],
  ])('"%s" inválido cae al valor por defecto', (query, expected) => {
    expect(parse(query)).toMatchObject(expected);
  });
});

describe('patchCatalogParams', () => {
  it('escribe solo lo que no es valor por defecto', () => {
    expect(patch('', { category: 'electronics' })).toBe('category=electronics');
    expect(patch('category=electronics', { category: 'all' })).toBe('');
  });

  it('cambiar un filtro vuelve a la página 1', () => {
    expect(patch('page=2&sort=rating', { q: 'gold' })).toBe('sort=rating&q=gold');
  });

  it('cambiar de página conserva los filtros', () => {
    expect(patch('category=jewelery', { page: 2 })).toBe('category=jewelery&page=2');
  });

  it('no toca parámetros ajenos al catálogo', () => {
    expect(patch('utm_source=test', { sort: 'rating' })).toBe('utm_source=test&sort=rating');
  });
});

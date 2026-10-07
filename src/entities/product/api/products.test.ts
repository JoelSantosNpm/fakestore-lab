import { QueryClient } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { HttpError } from '@/shared/api/fetch-json';
import { API_BASE_URL } from '@/shared/config/api';
import { server } from '@/shared/lib/testing/server';
import { productQueries } from './products';

const product = {
  id: 1,
  title: 'Backpack',
  price: 109.95,
  description: 'Your perfect pack for everyday use',
  category: "men's clothing",
  image: 'https://fakestoreapi.com/img/backpack.jpg',
  rating: { rate: 3.9, count: 120 },
};

const createClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

describe('productQueries', () => {
  it('all() devuelve el catálogo validado', async () => {
    server.use(http.get(`${API_BASE_URL}/products`, () => HttpResponse.json([product])));

    await expect(createClient().fetchQuery(productQueries.all())).resolves.toEqual([product]);
  });

  it('detail() pide el producto por id', async () => {
    server.use(
      http.get(`${API_BASE_URL}/products/:id`, ({ params }) =>
        HttpResponse.json({ ...product, id: Number(params.id) }),
      ),
    );

    await expect(createClient().fetchQuery(productQueries.detail(7))).resolves.toEqual({
      ...product,
      id: 7,
    });
  });

  it('falla si la respuesta no encaja con el schema', async () => {
    server.use(
      http.get(`${API_BASE_URL}/products`, () =>
        HttpResponse.json([{ ...product, price: 'gratis' }]),
      ),
    );

    await expect(createClient().fetchQuery(productQueries.all())).rejects.toBeInstanceOf(ZodError);
  });

  it('falla con HttpError si la API responde con error', async () => {
    server.use(http.get(`${API_BASE_URL}/products`, () => new HttpResponse(null, { status: 500 })));

    await expect(createClient().fetchQuery(productQueries.all())).rejects.toMatchObject({
      name: 'HttpError',
      status: 500,
    } satisfies Partial<HttpError>);
  });
});

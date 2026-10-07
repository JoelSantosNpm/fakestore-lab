import { queryOptions } from '@tanstack/react-query';
import { fetchJson } from '@/shared/api/fetch-json';
import { ProductSchema } from '../model/schema';

export const productQueries = {
  all: () =>
    queryOptions({
      queryKey: ['products'],
      queryFn: ({ signal }) => fetchJson('/products', ProductSchema.array(), signal),
    }),
  detail: (id: number) =>
    queryOptions({
      queryKey: ['products', id],
      queryFn: ({ signal }) => fetchJson(`/products/${id}`, ProductSchema, signal),
    }),
};

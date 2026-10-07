/** Producto con el shape de fakestoreapi para tests. */
export function makeProduct(
  overrides: Partial<{
    id: number;
    title: string;
    price: number;
    description: string;
    category: string;
    image: string;
    rating: { rate: number; count: number };
  }> = {},
) {
  const id = overrides.id ?? 1;
  return {
    id,
    title: `Producto ${id}`,
    price: 10,
    description: `Descripción del producto ${id}`,
    category: 'electronics',
    image: `https://fakestoreapi.com/img/${id}.jpg`,
    rating: { rate: 4, count: 100 },
    ...overrides,
  };
}

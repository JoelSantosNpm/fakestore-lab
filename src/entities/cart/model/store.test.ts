import { beforeEach, describe, expect, it } from 'vitest';
import type { Product } from '@/entities/product/@x/cart';
import { useCartStore } from './store';

const product = (id: number): Product => ({
  id,
  title: `Producto ${id}`,
  price: 10,
  description: '',
  category: 'electronics',
  image: 'https://fakestoreapi.com/img/p.jpg',
  rating: { rate: 4, count: 10 },
});

const items = () => useCartStore.getState().items;
const quantities = () => items().map((item) => [item.product.id, item.quantity]);

beforeEach(() => {
  localStorage.clear();
  useCartStore.setState(useCartStore.getInitialState(), true);
});

describe('useCartStore', () => {
  it('añade un producto nuevo con cantidad 1', () => {
    useCartStore.getState().addItem(product(1));

    expect(quantities()).toEqual([[1, 1]]);
  });

  it('añadir un producto que ya está incrementa su cantidad', () => {
    useCartStore.getState().addItem(product(1));
    useCartStore.getState().addItem(product(2));
    useCartStore.getState().addItem(product(1));

    expect(quantities()).toEqual([
      [1, 2],
      [2, 1],
    ]);
  });

  it('setQuantity fija la cantidad y elimina la línea si baja de 1', () => {
    useCartStore.getState().addItem(product(1));
    useCartStore.getState().addItem(product(2));

    useCartStore.getState().setQuantity(1, 5);
    useCartStore.getState().setQuantity(2, 0);

    expect(quantities()).toEqual([[1, 5]]);
  });

  it('removeItem elimina solo la línea indicada', () => {
    useCartStore.getState().addItem(product(1));
    useCartStore.getState().addItem(product(2));

    useCartStore.getState().removeItem(1);

    expect(quantities()).toEqual([[2, 1]]);
  });

  it('clear vacía el carrito', () => {
    useCartStore.getState().addItem(product(1));

    useCartStore.getState().clear();

    expect(items()).toEqual([]);
  });

  describe('persistencia', () => {
    const persist = (state: unknown) =>
      localStorage.setItem('fakestore-labs:cart', JSON.stringify({ state, version: 1 }));

    it('guarda los ítems en localStorage', () => {
      useCartStore.getState().addItem(product(1));

      expect(JSON.parse(localStorage.getItem('fakestore-labs:cart')!).state).toEqual({
        items: [{ product: product(1), quantity: 1 }],
      });
    });

    it('rehidrata un carrito válido', async () => {
      persist({ items: [{ product: product(3), quantity: 2 }] });

      await useCartStore.persist.rehydrate();

      expect(quantities()).toEqual([[3, 2]]);
    });

    it('descarta un carrito corrupto', async () => {
      persist({ items: [{ product: product(3), quantity: -2 }] });

      await useCartStore.persist.rehydrate();

      expect(items()).toEqual([]);
    });
  });
});

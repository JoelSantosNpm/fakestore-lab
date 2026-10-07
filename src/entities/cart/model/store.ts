import { z } from 'zod';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Product } from '@/entities/product/@x/cart';
import { mergeValidated } from '@/shared/lib/persist';
import { CartItemSchema, type CartItem } from './schema';

const PersistedCartSchema = z.object({ items: CartItemSchema.array() });

type CartState = {
  items: CartItem[];
  addItem: (product: Product) => void;
  removeItem: (productId: number) => void;
  setQuantity: (productId: number, quantity: number) => void;
  clear: () => void;
};

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      addItem: (product) =>
        set(({ items }) => {
          const exists = items.some((item) => item.product.id === product.id);
          return {
            items: exists
              ? items.map((item) =>
                  item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item,
                )
              : [...items, { product, quantity: 1 }],
          };
        }),
      removeItem: (productId) =>
        set(({ items }) => ({ items: items.filter((item) => item.product.id !== productId) })),
      setQuantity: (productId, quantity) =>
        set(({ items }) => ({
          items:
            quantity < 1
              ? items.filter((item) => item.product.id !== productId)
              : items.map((item) =>
                  item.product.id === productId
                    ? { ...item, quantity: Math.floor(quantity) }
                    : item,
                ),
        })),
      clear: () => set({ items: [] }),
    }),
    {
      name: 'fakestore-labs:cart',
      version: 1,
      partialize: ({ items }) => ({ items }),
      merge: mergeValidated(PersistedCartSchema),
    },
  ),
);

import { z } from 'zod';
import { ProductSchema } from '@/entities/product/@x/cart';

export const CartItemSchema = z.object({
  product: ProductSchema,
  quantity: z.number().int().positive(),
});
export type CartItem = z.infer<typeof CartItemSchema>;

import { z } from 'zod';

export const AnalyticsEventTypeEnum = z.enum([
  'page_view',
  'product_clicked',
  'add_to_cart',
  'remove_from_cart',
  'checkout_started',
  'checkout_completed',
  'experiment_exposure',
  'flag_changed',
]);
export type AnalyticsEventType = z.infer<typeof AnalyticsEventTypeEnum>;

export const AnalyticsEventSchema = z.object({
  id: z.uuid(),
  type: AnalyticsEventTypeEnum,
  timestamp: z.number(),
  payload: z.record(z.string(), z.unknown()).optional(),
  activeFlags: z.record(z.string(), z.union([z.boolean(), z.string()])),
});
export type AnalyticsEvent = z.infer<typeof AnalyticsEventSchema>;

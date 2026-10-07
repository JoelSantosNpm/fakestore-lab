import { z } from 'zod';

export const CTAColorEnum = z.enum(['blue', 'green', 'violet']);
export type CTAColorVariant = z.infer<typeof CTAColorEnum>;

// 'assigned': variante sorteada al azar para el visitante; 'override': elegida a mano en DevTools.
export const ExperimentSourceEnum = z.enum(['assigned', 'override']);
export type ExperimentSource = z.infer<typeof ExperimentSourceEnum>;

export const FeatureFlagsSchema = z.object({
  flags: z.object({
    shipping_banner_enabled: z.boolean(),
    express_checkout_flow: z.boolean(),
  }),
  experiments: z.object({
    cta_button_color: z.object({
      variant: CTAColorEnum,
      source: ExperimentSourceEnum,
    }),
  }),
});
export type FeatureFlags = z.infer<typeof FeatureFlagsSchema>;

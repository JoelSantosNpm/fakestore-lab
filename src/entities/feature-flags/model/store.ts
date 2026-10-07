import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { mergeValidated } from '@/shared/lib/persist';
import { assignVariant } from '../lib/variants';
import { FeatureFlagsSchema, type CTAColorVariant, type FeatureFlags } from './schema';

export type FlagName = keyof FeatureFlags['flags'];

type FeatureFlagsState = FeatureFlags & {
  setFlag: (name: FlagName, enabled: boolean) => void;
  overrideVariant: (variant: CTAColorVariant) => void;
  reassignVariant: () => void;
};

export const useFeatureFlagsStore = create<FeatureFlagsState>()(
  persist(
    (set) => ({
      flags: {
        shipping_banner_enabled: true,
        express_checkout_flow: false,
      },
      experiments: {
        cta_button_color: { variant: assignVariant(), source: 'assigned' },
      },
      setFlag: (name, enabled) => set(({ flags }) => ({ flags: { ...flags, [name]: enabled } })),
      overrideVariant: (variant) =>
        set({ experiments: { cta_button_color: { variant, source: 'override' } } }),
      reassignVariant: () =>
        set({
          experiments: { cta_button_color: { variant: assignVariant(), source: 'assigned' } },
        }),
    }),
    {
      name: 'fakestore-labs:feature-flags',
      version: 1,
      partialize: ({ flags, experiments }) => ({ flags, experiments }),
      merge: mergeValidated(FeatureFlagsSchema),
    },
  ),
);

import { useAnalyticsStore } from '@/entities/analytics';
import {
  useFeatureFlagsStore,
  type CTAColorVariant,
  type FlagName,
} from '@/entities/feature-flags';

const track = (flag: string, value: boolean | string) =>
  useAnalyticsStore.getState().track('flag_changed', { flag, value });

export function setFlag(name: FlagName, enabled: boolean) {
  useFeatureFlagsStore.getState().setFlag(name, enabled);
  track(name, enabled);
}

export function overrideVariant(variant: CTAColorVariant) {
  useFeatureFlagsStore.getState().overrideVariant(variant);
  track('cta_button_color', variant);
}

export function reassignVariant() {
  useFeatureFlagsStore.getState().reassignVariant();
  track('cta_button_color', useFeatureFlagsStore.getState().experiments.cta_button_color.variant);
}

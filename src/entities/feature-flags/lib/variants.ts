import { CTAColorEnum, type CTAColorVariant, type FeatureFlags } from '../model/schema';

/** Sortea una variante del experimento con probabilidad uniforme. */
export function assignVariant(random: () => number = Math.random): CTAColorVariant {
  const variants = CTAColorEnum.options;
  return variants[Math.min(Math.floor(random() * variants.length), variants.length - 1)];
}

/** Flags y experimentos aplanados, tal como se adjuntan a cada evento de analytics. */
export function getActiveFlags({ flags, experiments }: FeatureFlags) {
  return {
    ...flags,
    cta_button_color: experiments.cta_button_color.variant,
  };
}

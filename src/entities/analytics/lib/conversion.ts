import type { AnalyticsEvent } from '../model/schema';

export type VariantConversion = {
  exposures: number;
  addToCart: number;
  checkouts: number;
};

/** Embudo por variante de un experimento, agrupando por el valor de la flag en cada evento. */
export function getConversionByVariant(events: AnalyticsEvent[], experiment: string) {
  const byVariant: Record<string, VariantConversion> = {};

  for (const event of events) {
    const variant = event.activeFlags[experiment];
    if (typeof variant !== 'string') continue;

    const funnel = (byVariant[variant] ??= { exposures: 0, addToCart: 0, checkouts: 0 });
    if (event.type === 'experiment_exposure') funnel.exposures++;
    else if (event.type === 'add_to_cart') funnel.addToCart++;
    else if (event.type === 'checkout_completed') funnel.checkouts++;
  }

  return byVariant;
}

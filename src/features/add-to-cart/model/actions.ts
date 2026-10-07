import { useAnalyticsStore } from '@/entities/analytics';
import { useCartStore } from '@/entities/cart';
import { useFeatureFlagsStore } from '@/entities/feature-flags';
import type { Product } from '@/entities/product';

const EXPOSURES_KEY = 'fakestore-labs:cta-exposures';

export function addToCart(product: Product) {
  useCartStore.getState().addItem(product);
  useAnalyticsStore
    .getState()
    .track('add_to_cart', { productId: product.id, title: product.title, price: product.price });
}

const readExposures = (): string[] => {
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(EXPOSURES_KEY) ?? '[]');
    return Array.isArray(stored) ? stored.map(String) : [];
  } catch {
    return [];
  }
};

/** Registra que el visitante ha visto el CTA con la variante actual: una vez por sesión y variante. */
export function trackCtaExposure() {
  const { variant, source } = useFeatureFlagsStore.getState().experiments.cta_button_color;
  const exposures = readExposures();
  if (exposures.includes(variant)) return;

  sessionStorage.setItem(EXPOSURES_KEY, JSON.stringify([...exposures, variant]));
  useAnalyticsStore
    .getState()
    .track('experiment_exposure', { experiment: 'cta_button_color', variant, source });
}

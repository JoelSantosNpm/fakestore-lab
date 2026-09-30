import { Truck } from 'lucide-react';
import { FREE_SHIPPING_THRESHOLD } from '@/entities/cart';
import { useFeatureFlagsStore } from '@/entities/feature-flags';
import { formatPrice } from '@/shared/lib/format';

const threshold = formatPrice(FREE_SHIPPING_THRESHOLD).replace('.00', '');

export function ShippingBanner() {
  const isEnabled = useFeatureFlagsStore((state) => state.flags.shipping_banner_enabled);

  if (!isEnabled) return null;

  return (
    <aside
      aria-label="Promoción de envío"
      className="flex items-center justify-center gap-2 bg-primary px-4 py-1.5 text-center text-xs font-medium text-primary-foreground"
    >
      <Truck aria-hidden="true" className="size-4" />
      Envío gratis a partir de {threshold}
    </aside>
  );
}

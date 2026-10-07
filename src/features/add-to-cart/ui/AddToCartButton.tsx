import { useEffect } from 'react';
import { ShoppingCart } from 'lucide-react';
import { useFeatureFlagsStore, type CTAColorVariant } from '@/entities/feature-flags';
import type { Product } from '@/entities/product';
import { cn } from '@/shared/lib/utils';
import { addToCart, trackCtaExposure } from '../model/actions';

const VARIANT_CLASSES: Record<CTAColorVariant, string> = {
  blue: 'bg-blue-600 hover:bg-blue-700 text-white',
  // emerald-600 con texto blanco no llega al contraste AA (4.5:1); emerald-700 sí.
  green: 'bg-emerald-700 hover:bg-emerald-800 text-white',
  violet: 'bg-violet-600 hover:bg-violet-700 text-white',
};

export function AddToCartButton({ product, className }: { product: Product; className?: string }) {
  const variant = useFeatureFlagsStore((state) => state.experiments.cta_button_color.variant);

  useEffect(() => {
    trackCtaExposure();
  }, [variant]);

  return (
    <button
      type="button"
      data-variant={variant}
      onClick={() => addToCart(product)}
      className={cn(
        'inline-flex h-9 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
        VARIANT_CLASSES[variant],
        className,
      )}
    >
      <ShoppingCart aria-hidden="true" className="size-4" />
      Añadir al carrito
    </button>
  );
}

import { Star } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import type { Product } from '../model/schema';

const STARS = [1, 2, 3, 4, 5];

export function Rating({ rating, className }: { rating: Product['rating']; className?: string }) {
  return (
    <div className={cn('flex items-center gap-1.5 text-sm', className)}>
      <span
        role="img"
        aria-label={`Valoración: ${rating.rate} de 5`}
        className="flex text-amber-500"
      >
        {STARS.map((star) => (
          <Star
            key={star}
            aria-hidden="true"
            className={cn('size-4', star <= Math.round(rating.rate) && 'fill-current')}
          />
        ))}
      </span>
      <span className="font-medium tabular-nums">{rating.rate}</span>
      <span className="text-muted-foreground">({rating.count})</span>
    </div>
  );
}

import { Shuffle } from 'lucide-react';
import { CTAColorEnum, useFeatureFlagsStore, type CTAColorVariant } from '@/entities/feature-flags';
import { overrideVariant, reassignVariant } from '@/features/toggle-flag';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';

const SWATCH: Record<CTAColorVariant, string> = {
  blue: 'bg-blue-600',
  green: 'bg-emerald-600',
  violet: 'bg-violet-600',
};

export function ExperimentsTab() {
  const { variant, source } = useFeatureFlagsStore((state) => state.experiments.cta_button_color);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p id="experiment-cta" className="font-medium">
            Color del CTA
          </p>
          <code className="text-[0.7rem] text-muted-foreground">cta_button_color</code>
        </div>
        <Badge variant={source === 'assigned' ? 'secondary' : 'outline'}>
          {source === 'assigned' ? 'Asignada al azar' : 'Forzada a mano'}
        </Badge>
      </div>

      <div role="radiogroup" aria-labelledby="experiment-cta" className="flex gap-2">
        {CTAColorEnum.options.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={option === variant}
            onClick={() => overrideVariant(option)}
            className={cn(
              'flex flex-1 items-center justify-center gap-2 rounded-lg border px-2 py-1.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
              option === variant ? 'border-foreground font-medium' : 'border-border',
            )}
          >
            <span aria-hidden="true" className={cn('size-3 rounded-full', SWATCH[option])} />
            {option}
          </button>
        ))}
      </div>

      <Button variant="outline" size="sm" className="self-start" onClick={reassignVariant}>
        <Shuffle data-icon="inline-start" />
        Volver a sortear
      </Button>
    </div>
  );
}

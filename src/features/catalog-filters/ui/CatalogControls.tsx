import { LayoutGrid, List } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { NativeSelect, NativeSelectOption } from '@/shared/ui/native-select';
import { CATEGORIES, PER_PAGE_OPTIONS, SORT_OPTIONS, type CatalogParams } from '../model/params';
import { useCatalogParams } from '../model/use-catalog-params';
import { useViewStore } from '../model/view-store';

const VIEW_MODES = [
  { value: 'grid', label: 'Vista en cuadrícula', Icon: LayoutGrid },
  { value: 'list', label: 'Vista en lista', Icon: List },
] as const;

export function CatalogControls() {
  const [params, setParams] = useCatalogParams();
  const viewMode = useViewStore((state) => state.viewMode);
  const setViewMode = useViewStore((state) => state.setViewMode);

  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Categorías" className="flex flex-wrap gap-2">
        {CATEGORIES.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={params.category === value}
            onClick={() => setParams({ category: value })}
            className={cn(
              'rounded-full border px-3 py-1 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
              params.category === value
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border hover:bg-muted',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect
          aria-label="Ordenar por"
          value={params.sort}
          onChange={(event) => setParams({ sort: event.target.value as CatalogParams['sort'] })}
        >
          {SORT_OPTIONS.map(({ value, label }) => (
            <NativeSelectOption key={value} value={value}>
              {label}
            </NativeSelectOption>
          ))}
        </NativeSelect>

        <NativeSelect
          aria-label="Productos por página"
          value={params.perPage}
          onChange={(event) =>
            setParams({ perPage: event.target.value as CatalogParams['perPage'] })
          }
        >
          {PER_PAGE_OPTIONS.map(({ value, label }) => (
            <NativeSelectOption key={value} value={value}>
              {label}
            </NativeSelectOption>
          ))}
        </NativeSelect>

        <div role="group" aria-label="Tipo de vista" className="ml-auto flex gap-1">
          {VIEW_MODES.map(({ value, label, Icon }) => (
            <Button
              key={value}
              variant={viewMode === value ? 'secondary' : 'ghost'}
              size="icon"
              aria-label={label}
              aria-pressed={viewMode === value}
              onClick={() => setViewMode(value)}
            >
              <Icon />
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}

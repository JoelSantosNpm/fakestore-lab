import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useCatalogParams } from '../model/use-catalog-params';

export function Pagination({ page, pageCount }: { page: number; pageCount: number }) {
  const [, setParams] = useCatalogParams();

  if (pageCount <= 1) return null;

  return (
    <nav aria-label="Paginación" className="flex items-center justify-center gap-3">
      <Button
        variant="outline"
        size="sm"
        disabled={page <= 1}
        onClick={() => setParams({ page: page - 1 })}
      >
        <ChevronLeft data-icon="inline-start" />
        Anterior
      </Button>
      <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
        Página {page} de {pageCount}
      </p>
      <Button
        variant="outline"
        size="sm"
        disabled={page >= pageCount}
        onClick={() => setParams({ page: page + 1 })}
      >
        Siguiente
        <ChevronRight data-icon="inline-end" />
      </Button>
    </nav>
  );
}

import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Input } from '@/shared/ui/input';
import { patchCatalogParams } from '../model/params';

const DEBOUNCE_MS = 300;

/** Buscador global: filtra el catálogo por título escribiendo `q` en la URL tras un debounce. */
export function SearchInput({ className }: { className?: string }) {
  const [searchParams] = useSearchParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const urlQuery = pathname === '/' ? (searchParams.get('q') ?? '') : '';

  const [value, setValue] = useState(urlQuery);
  const [syncedQuery, setSyncedQuery] = useState(urlQuery);
  // La URL manda cuando cambia por otra vía (atrás/adelante, "limpiar filtros").
  if (urlQuery !== syncedQuery) {
    setSyncedQuery(urlQuery);
    if (urlQuery !== value.trim()) setValue(urlQuery);
  }

  useEffect(() => {
    const query = value.trim();
    if (query === urlQuery) return;

    const timeout = setTimeout(() => {
      const base = pathname === '/' ? searchParams : new URLSearchParams();
      const search = patchCatalogParams(base, { q: query }).toString();
      navigate({ pathname: '/', search }, { replace: pathname === '/' });
    }, DEBOUNCE_MS);
    return () => clearTimeout(timeout);
  }, [value, urlQuery, pathname, searchParams, navigate]);

  return (
    <search className={className}>
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          aria-label="Buscar productos"
          placeholder="Buscar productos…"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          className="pl-8"
        />
      </div>
    </search>
  );
}

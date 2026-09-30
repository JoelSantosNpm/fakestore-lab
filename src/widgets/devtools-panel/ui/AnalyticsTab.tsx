import { useState } from 'react';
import { ChevronRight, Trash2 } from 'lucide-react';
import {
  getConversionByVariant,
  useAnalyticsStore,
  type AnalyticsEvent,
} from '@/entities/analytics';
import { CTAColorEnum } from '@/entities/feature-flags';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

const timeFormat = new Intl.DateTimeFormat('es-ES', { timeStyle: 'medium' });

function ConversionTable({ events }: { events: AnalyticsEvent[] }) {
  const conversion = getConversionByVariant(events, 'cta_button_color');

  return (
    <table className="w-full text-xs">
      <caption className="mb-1 text-left font-medium">Conversión por variante del CTA</caption>
      <thead className="text-muted-foreground">
        <tr>
          <th scope="col" className="text-left font-normal">
            Variante
          </th>
          <th scope="col" className="text-right font-normal">
            Exposiciones
          </th>
          <th scope="col" className="text-right font-normal">
            Al carrito
          </th>
          <th scope="col" className="text-right font-normal">
            Compras
          </th>
        </tr>
      </thead>
      <tbody>
        {CTAColorEnum.options.map((variant) => {
          const funnel = conversion[variant] ?? { exposures: 0, addToCart: 0, checkouts: 0 };
          return (
            <tr key={variant}>
              <th scope="row" className="text-left font-medium">
                {variant}
              </th>
              <td className="text-right tabular-nums">{funnel.exposures}</td>
              <td className="text-right tabular-nums">{funnel.addToCart}</td>
              <td className="text-right tabular-nums">{funnel.checkouts}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function EventRow({ event }: { event: AnalyticsEvent }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const detailsId = `event-${event.id}`;

  return (
    <li className="border-b border-border last:border-b-0">
      <button
        type="button"
        aria-expanded={isExpanded}
        aria-controls={detailsId}
        onClick={() => setIsExpanded((expanded) => !expanded)}
        className="flex w-full items-center gap-2 py-1.5 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <ChevronRight
          aria-hidden="true"
          className={cn('size-3.5 shrink-0 transition-transform', isExpanded && 'rotate-90')}
        />
        <code className="flex-1 text-xs">{event.type}</code>
        <time
          dateTime={new Date(event.timestamp).toISOString()}
          className="text-[0.7rem] text-muted-foreground tabular-nums"
        >
          {timeFormat.format(event.timestamp)}
        </time>
      </button>
      {isExpanded && (
        <pre id={detailsId} className="mb-2 overflow-x-auto rounded-md bg-muted p-2 text-[0.7rem]">
          {JSON.stringify({ payload: event.payload, activeFlags: event.activeFlags }, null, 2)}
        </pre>
      )}
    </li>
  );
}

export function AnalyticsTab() {
  const events = useAnalyticsStore((state) => state.events);
  const reset = useAnalyticsStore((state) => state.reset);

  return (
    <div className="flex flex-col gap-3">
      <ConversionTable events={events} />

      <div className="flex items-center justify-between">
        <p className="font-medium" aria-live="polite">
          {events.length} {events.length === 1 ? 'evento' : 'eventos'}
        </p>
        <Button variant="outline" size="sm" onClick={reset} disabled={events.length === 0}>
          <Trash2 data-icon="inline-start" />
          Resetear
        </Button>
      </div>

      {events.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Aún no hay eventos. Navega, añade al carrito o cambia una flag.
        </p>
      ) : (
        <ul aria-label="Eventos de analytics" className="max-h-56 overflow-y-auto pr-1">
          {events.map((event) => (
            <EventRow key={event.id} event={event} />
          ))}
        </ul>
      )}
    </div>
  );
}

import { beforeEach, describe, expect, it } from 'vitest';
import { useFeatureFlagsStore } from '@/entities/feature-flags/@x/analytics';
import { AnalyticsEventSchema } from './schema';
import { MAX_EVENTS, useAnalyticsStore } from './store';

const events = () => useAnalyticsStore.getState().events;
const track = useAnalyticsStore.getState().track;

beforeEach(() => {
  localStorage.clear();
  useAnalyticsStore.setState(useAnalyticsStore.getInitialState(), true);
  useFeatureFlagsStore.setState({
    flags: { shipping_banner_enabled: true, express_checkout_flow: false },
    experiments: { cta_button_color: { variant: 'green', source: 'assigned' } },
  });
});

describe('useAnalyticsStore', () => {
  it('track registra un evento válido con las flags activas en ese momento', () => {
    track('add_to_cart', { productId: 7 });

    expect(events()).toHaveLength(1);
    expect(AnalyticsEventSchema.safeParse(events()[0]).success).toBe(true);
    expect(events()[0]).toMatchObject({
      type: 'add_to_cart',
      payload: { productId: 7 },
      activeFlags: {
        shipping_banner_enabled: true,
        express_checkout_flow: false,
        cta_button_color: 'green',
      },
    });
  });

  it('cada evento conserva las flags con las que se emitió', () => {
    track('page_view');
    useFeatureFlagsStore.getState().overrideVariant('violet');
    track('page_view');

    expect(events().map((event) => event.activeFlags.cta_button_color)).toEqual([
      'violet',
      'green',
    ]);
  });

  it('un evento sin payload no lleva la clave payload', () => {
    track('page_view');

    expect(events()[0]).not.toHaveProperty('payload');
  });

  it('guarda el más reciente primero y conserva como máximo MAX_EVENTS', () => {
    for (let index = 0; index < MAX_EVENTS + 5; index++) {
      track('page_view', { index });
    }

    expect(events()).toHaveLength(MAX_EVENTS);
    expect(events()[0].payload).toEqual({ index: MAX_EVENTS + 4 });
    expect(events().at(-1)?.payload).toEqual({ index: 5 });
  });

  it('reset borra todos los eventos', () => {
    track('page_view');

    useAnalyticsStore.getState().reset();

    expect(events()).toEqual([]);
  });

  it('descarta eventos persistidos que no encajan con el schema', async () => {
    localStorage.setItem(
      'fakestore-labs:analytics',
      JSON.stringify({ state: { events: [{ id: 'no-uuid', type: 'page_view' }] }, version: 1 }),
    );

    await useAnalyticsStore.persist.rehydrate();

    expect(events()).toEqual([]);
  });
});

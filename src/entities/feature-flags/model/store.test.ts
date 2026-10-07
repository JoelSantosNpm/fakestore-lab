import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CTAColorEnum } from './schema';
import { useFeatureFlagsStore } from './store';

const state = () => useFeatureFlagsStore.getState();

beforeEach(() => {
  localStorage.clear();
  useFeatureFlagsStore.setState(useFeatureFlagsStore.getInitialState(), true);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useFeatureFlagsStore', () => {
  it('arranca con el banner activo, el express apagado y una variante asignada', () => {
    expect(state().flags).toEqual({ shipping_banner_enabled: true, express_checkout_flow: false });
    expect(CTAColorEnum.options).toContain(state().experiments.cta_button_color.variant);
    expect(state().experiments.cta_button_color.source).toBe('assigned');
  });

  it('setFlag cambia solo la flag indicada', () => {
    state().setFlag('express_checkout_flow', true);

    expect(state().flags).toEqual({ shipping_banner_enabled: true, express_checkout_flow: true });
  });

  it('overrideVariant fuerza la variante y la marca como override', () => {
    state().overrideVariant('violet');

    expect(state().experiments.cta_button_color).toEqual({ variant: 'violet', source: 'override' });
  });

  it('reassignVariant vuelve a sortear y la marca como assigned', () => {
    state().overrideVariant('violet');
    vi.spyOn(Math, 'random').mockReturnValue(0.5);

    state().reassignVariant();

    expect(state().experiments.cta_button_color).toEqual({ variant: 'green', source: 'assigned' });
  });

  describe('persistencia', () => {
    const persist = (persisted: unknown) =>
      localStorage.setItem(
        'fakestore-labs:feature-flags',
        JSON.stringify({ state: persisted, version: 1 }),
      );

    it('rehidrata la variante del visitante', async () => {
      persist({
        flags: { shipping_banner_enabled: false, express_checkout_flow: true },
        experiments: { cta_button_color: { variant: 'blue', source: 'assigned' } },
      });

      await useFeatureFlagsStore.persist.rehydrate();

      expect(state().flags.express_checkout_flow).toBe(true);
      expect(state().experiments.cta_button_color).toEqual({ variant: 'blue', source: 'assigned' });
    });

    it('descarta un estado con una variante desconocida', async () => {
      const before = state().experiments;
      persist({
        flags: { shipping_banner_enabled: false, express_checkout_flow: true },
        experiments: { cta_button_color: { variant: 'red', source: 'assigned' } },
      });

      await useFeatureFlagsStore.persist.rehydrate();

      expect(state().flags.express_checkout_flow).toBe(false);
      expect(state().experiments).toEqual(before);
    });
  });
});

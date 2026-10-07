import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAnalyticsStore } from '@/entities/analytics';
import { useFeatureFlagsStore } from '@/entities/feature-flags';
import { overrideVariant, reassignVariant, setFlag } from './actions';

const flags = () => useFeatureFlagsStore.getState();
const lastEvent = () => useAnalyticsStore.getState().events[0];

beforeEach(() => {
  localStorage.clear();
  useAnalyticsStore.setState({ events: [] });
  useFeatureFlagsStore.setState({
    flags: { shipping_banner_enabled: true, express_checkout_flow: false },
    experiments: { cta_button_color: { variant: 'blue', source: 'assigned' } },
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('toggle-flag', () => {
  it('setFlag cambia la flag y emite flag_changed con el valor ya aplicado', () => {
    setFlag('express_checkout_flow', true);

    expect(flags().flags.express_checkout_flow).toBe(true);
    expect(lastEvent()).toMatchObject({
      type: 'flag_changed',
      payload: { flag: 'express_checkout_flow', value: true },
      activeFlags: { express_checkout_flow: true },
    });
  });

  it('overrideVariant fuerza la variante y lo registra', () => {
    overrideVariant('violet');

    expect(flags().experiments.cta_button_color).toEqual({ variant: 'violet', source: 'override' });
    expect(lastEvent()).toMatchObject({
      type: 'flag_changed',
      payload: { flag: 'cta_button_color', value: 'violet' },
    });
  });

  it('reassignVariant vuelve a sortear y registra la variante resultante', () => {
    overrideVariant('violet');
    vi.spyOn(Math, 'random').mockReturnValue(0.5);

    reassignVariant();

    expect(flags().experiments.cta_button_color).toEqual({ variant: 'green', source: 'assigned' });
    expect(lastEvent().payload).toEqual({ flag: 'cta_button_color', value: 'green' });
  });
});

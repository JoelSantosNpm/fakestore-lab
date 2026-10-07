import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { useAnalyticsStore } from '@/entities/analytics';
import { useFeatureFlagsStore } from '@/entities/feature-flags';
import { useDevToolsStore } from '@/features/toggle-devtools';
import { DevToolsPanel } from './DevToolsPanel';

const flags = () => useFeatureFlagsStore.getState();

beforeEach(() => {
  localStorage.clear();
  useDevToolsStore.setState({ isOpen: true });
  useAnalyticsStore.setState({ events: [] });
  useFeatureFlagsStore.setState({
    flags: { shipping_banner_enabled: true, express_checkout_flow: false },
    experiments: { cta_button_color: { variant: 'blue', source: 'assigned' } },
  });
});

describe('DevToolsPanel', () => {
  it('no se muestra cerrado y se cierra desde su botón', async () => {
    const user = userEvent.setup();
    render(<DevToolsPanel />);

    await user.click(screen.getByRole('button', { name: 'Cerrar DevTools' }));

    expect(useDevToolsStore.getState().isOpen).toBe(false);
  });

  it('los switches reflejan y cambian las feature flags', async () => {
    const user = userEvent.setup();
    render(<DevToolsPanel />);

    const banner = screen.getByRole('switch', { name: 'Banner de envío' });
    const express = screen.getByRole('switch', { name: 'Checkout express' });
    expect(banner).toBeChecked();
    expect(express).not.toBeChecked();

    await user.click(express);

    expect(express).toBeChecked();
    expect(flags().flags.express_checkout_flow).toBe(true);
  });

  it('el selector del experimento fuerza una variante y se puede volver a sortear', async () => {
    const user = userEvent.setup();
    render(<DevToolsPanel />);
    await user.click(screen.getByRole('tab', { name: 'Experimentos' }));

    expect(screen.getByRole('radio', { name: 'blue' })).toBeChecked();
    expect(screen.getByText('Asignada al azar')).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'violet' }));

    expect(screen.getByRole('radio', { name: 'violet' })).toBeChecked();
    expect(screen.getByText('Forzada a mano')).toBeInTheDocument();
    expect(flags().experiments.cta_button_color).toEqual({ variant: 'violet', source: 'override' });

    await user.click(screen.getByRole('button', { name: 'Volver a sortear' }));

    expect(screen.getByText('Asignada al azar')).toBeInTheDocument();
    expect(flags().experiments.cta_button_color.source).toBe('assigned');
  });

  it('el feed de analytics muestra los eventos en vivo, su payload y se puede resetear', async () => {
    const user = userEvent.setup();
    render(<DevToolsPanel />);

    await user.click(screen.getByRole('switch', { name: 'Checkout express' }));
    await user.click(screen.getByRole('tab', { name: 'Analytics' }));

    const feed = screen.getByRole('list', { name: 'Eventos de analytics' });
    expect(within(feed).getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText('1 evento')).toBeInTheDocument();

    await user.click(within(feed).getByRole('button', { name: /flag_changed/ }));

    expect(within(feed).getByText(/"flag": "express_checkout_flow"/)).toBeInTheDocument();
    expect(within(feed).getByText(/"cta_button_color": "blue"/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Resetear' }));

    expect(screen.queryByRole('list', { name: 'Eventos de analytics' })).not.toBeInTheDocument();
    expect(screen.getByText('0 eventos')).toBeInTheDocument();
    expect(useAnalyticsStore.getState().events).toEqual([]);
  });

  it('la tabla de conversión cuenta el embudo por variante', async () => {
    const user = userEvent.setup();
    const { track } = useAnalyticsStore.getState();
    track('experiment_exposure');
    track('add_to_cart', { productId: 1 });
    track('add_to_cart', { productId: 2 });
    track('checkout_completed');
    render(<DevToolsPanel />);

    await user.click(screen.getByRole('tab', { name: 'Analytics' }));

    const cells = (variant: string) =>
      within(screen.getByRole('row', { name: new RegExp(`^${variant}`) }))
        .getAllByRole('cell')
        .map((cell) => cell.textContent);
    expect(cells('blue')).toEqual(['1', '2', '1']);
    expect(cells('green')).toEqual(['0', '0', '0']);
  });
});

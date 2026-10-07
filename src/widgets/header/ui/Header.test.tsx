import { act, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useFeatureFlagsStore } from '@/entities/feature-flags';
import { renderWithProviders } from '@/shared/lib/testing/render';
import { Header } from './Header';

beforeEach(() => {
  localStorage.clear();
  useFeatureFlagsStore.setState({
    flags: { shipping_banner_enabled: true, express_checkout_flow: false },
    experiments: { cta_button_color: { variant: 'blue', source: 'assigned' } },
  });
});

describe('Header', () => {
  it('muestra el logo, el buscador y los accesos a carrito, tema y DevTools', () => {
    renderWithProviders(<Header />);

    expect(screen.getByRole('link', { name: /FakeStore Labs/ })).toHaveAttribute('href', '/');
    expect(screen.getByText('DEV / LABS')).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Buscar productos' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Abrir carrito/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Cambiar a modo/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir DevTools' })).toBeInTheDocument();
  });

  it('el banner de envío depende de shipping_banner_enabled', () => {
    renderWithProviders(<Header />);
    expect(screen.getByText('Envío gratis a partir de $50')).toBeInTheDocument();

    act(() => useFeatureFlagsStore.getState().setFlag('shipping_banner_enabled', false));

    expect(screen.queryByText('Envío gratis a partir de $50')).not.toBeInTheDocument();
  });
});

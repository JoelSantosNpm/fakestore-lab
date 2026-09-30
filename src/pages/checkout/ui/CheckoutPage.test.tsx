import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { sileo } from 'sileo';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAnalyticsStore } from '@/entities/analytics';
import { useCartStore } from '@/entities/cart';
import { makeProduct } from '@/shared/lib/testing/products';
import { renderWithProviders } from '@/shared/lib/testing/render';
import { CheckoutPage } from './CheckoutPage';

vi.mock('sileo', () => ({ sileo: { success: vi.fn() } }));

const renderPage = () =>
  renderWithProviders(<CheckoutPage />, { route: '/checkout', path: '/checkout' });

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  useAnalyticsStore.setState({ events: [] });
  useCartStore.setState({
    items: [
      { product: makeProduct({ id: 1, title: 'Mochila', price: 20 }), quantity: 2 },
      { product: makeProduct({ id: 2, title: 'Anillo', price: 9.5 }), quantity: 1 },
    ],
  });
});

describe('CheckoutPage', () => {
  it('con el carrito vacío invita a volver al catálogo en vez de mostrar el formulario', () => {
    useCartStore.setState({ items: [] });
    renderPage();

    expect(screen.getByRole('heading', { name: 'Tu carrito está vacío' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirmar compra' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver al catálogo' })).toHaveAttribute('href', '/');
  });

  it('muestra el resumen de compra junto al formulario', () => {
    renderPage();

    const summary = within(screen.getByRole('complementary', { name: 'Resumen de compra' }));
    expect(summary.getAllByRole('listitem')).toHaveLength(2);
    expect(summary.getByText('$40.00')).toBeInTheDocument();
    expect(summary.getAllByRole('definition').map((row) => row.textContent)).toEqual([
      '$49.50',
      '$4.99',
      '$54.49',
    ]);
  });

  it('confirmar la compra vacía el carrito, emite checkout_completed, avisa y vuelve al catálogo', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText('Nombre'), 'Ada Lovelace');
    await user.type(screen.getByLabelText('Email'), 'ada@example.com');
    await user.type(screen.getByLabelText('Dirección'), 'Calle Mayor 1');
    await user.type(screen.getByLabelText('Ciudad'), 'Madrid');
    await user.type(screen.getByLabelText('Código postal'), '28013');
    await user.type(screen.getByLabelText('Número de tarjeta'), '4242424242424242');
    await user.type(screen.getByLabelText('Caducidad'), '12/99');
    await user.type(screen.getByLabelText('CVC'), '123');
    await user.click(screen.getByRole('button', { name: 'Confirmar compra' }));

    await vi.waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/));
    expect(useCartStore.getState().items).toEqual([]);
    expect(useAnalyticsStore.getState().events[0]).toMatchObject({
      type: 'checkout_completed',
      payload: { flow: 'standard', itemCount: 3, total: 54.49 },
    });
    expect(sileo.success).toHaveBeenCalledOnce();
  });
});

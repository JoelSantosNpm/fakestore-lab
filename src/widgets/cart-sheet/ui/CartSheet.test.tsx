import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { sileo } from 'sileo';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAnalyticsStore } from '@/entities/analytics';
import { useCartStore } from '@/entities/cart';
import { useFeatureFlagsStore } from '@/entities/feature-flags';
import { useCartDrawerStore } from '@/features/toggle-cart';
import { makeProduct } from '@/shared/lib/testing/products';
import { renderWithProviders } from '@/shared/lib/testing/render';
import { CartSheet } from './CartSheet';

vi.mock('sileo', () => ({ sileo: { success: vi.fn() } }));

const backpack = makeProduct({ id: 1, title: 'Mochila', price: 20 });
const ring = makeProduct({ id: 2, title: 'Anillo', price: 9.5 });

const summary = () => {
  const rows = screen.getAllByRole('definition').map((row) => row.textContent);
  return { subtotal: rows[0], shipping: rows[1], total: rows[2] };
};
const events = () => useAnalyticsStore.getState().events;

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  useCartDrawerStore.setState({ isOpen: true });
  useAnalyticsStore.setState({ events: [] });
  useCartStore.setState({
    items: [
      { product: backpack, quantity: 1 },
      { product: ring, quantity: 2 },
    ],
  });
  useFeatureFlagsStore.setState({
    flags: { shipping_banner_enabled: true, express_checkout_flow: false },
    experiments: { cta_button_color: { variant: 'blue', source: 'assigned' } },
  });
});

describe('CartSheet', () => {
  it('lista las líneas del carrito con sus totales y el envío', () => {
    renderWithProviders(<CartSheet />);

    const lines = within(screen.getByRole('list', { name: 'Productos en el carrito' }));
    expect(lines.getAllByRole('listitem')).toHaveLength(2);
    expect(lines.getByText('Mochila')).toBeInTheDocument();
    expect(lines.getByLabelText('Cantidad de Anillo')).toHaveTextContent('2');
    expect(screen.getByText('3 artículos')).toBeInTheDocument();
    expect(summary()).toEqual({ subtotal: '$39.00', shipping: '$4.99', total: '$43.99' });
    expect(screen.getByRole('status')).toHaveTextContent('Te faltan $11.00 para el envío gratis.');
  });

  it('los botones + y − cambian la cantidad y recalculan el total', async () => {
    const user = userEvent.setup();
    renderWithProviders(<CartSheet />);

    await user.click(screen.getByRole('button', { name: 'Añadir una unidad de Mochila' }));

    expect(screen.getByLabelText('Cantidad de Mochila')).toHaveTextContent('2');
    expect(summary()).toEqual({ subtotal: '$59.00', shipping: 'Gratis', total: '$59.00' });
    expect(screen.getByRole('status')).toHaveTextContent('¡Tienes envío gratis!');

    await user.click(screen.getByRole('button', { name: 'Quitar una unidad de Anillo' }));

    expect(screen.getByLabelText('Cantidad de Anillo')).toHaveTextContent('1');
    expect(summary().subtotal).toBe('$49.50');
  });

  it('la papelera elimina la línea y emite remove_from_cart', async () => {
    const user = userEvent.setup();
    renderWithProviders(<CartSheet />);

    await user.click(screen.getByRole('button', { name: 'Eliminar Anillo del carrito' }));

    expect(screen.queryByText('Anillo')).not.toBeInTheDocument();
    expect(useCartStore.getState().items).toEqual([{ product: backpack, quantity: 1 }]);
    expect(events()[0]).toMatchObject({ type: 'remove_from_cart', payload: { productId: 2 } });
  });

  it('bajar de una unidad elimina la línea', async () => {
    const user = userEvent.setup();
    renderWithProviders(<CartSheet />);

    await user.click(screen.getByRole('button', { name: 'Quitar una unidad de Mochila' }));

    expect(screen.queryByText('Mochila')).not.toBeInTheDocument();
  });

  it('con la flag del banner apagada no muestra el aviso de envío gratis', () => {
    useFeatureFlagsStore.getState().setFlag('shipping_banner_enabled', false);
    renderWithProviders(<CartSheet />);

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(summary().shipping).toBe('$4.99');
  });

  it('vacío muestra el estado vacío y permite cerrarlo', async () => {
    const user = userEvent.setup();
    useCartStore.setState({ items: [] });
    renderWithProviders(<CartSheet />);

    expect(screen.getByText('Tu carrito está vacío.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Finalizar compra' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Seguir comprando' }));

    expect(useCartDrawerStore.getState().isOpen).toBe(false);
  });

  it('Finalizar compra lleva a /checkout, cierra el carrito y emite checkout_started', async () => {
    const user = userEvent.setup();
    renderWithProviders(<CartSheet />);

    await user.click(screen.getByRole('button', { name: 'Finalizar compra' }));

    expect(screen.getByTestId('location')).toHaveTextContent('/checkout');
    expect(useCartDrawerStore.getState().isOpen).toBe(false);
    expect(events()[0]).toMatchObject({
      type: 'checkout_started',
      payload: { flow: 'standard', itemCount: 3, total: 43.99 },
    });
  });

  it('con express_checkout_flow activo paga en 1 clic desde un modal sin salir del carrito', async () => {
    const user = userEvent.setup();
    useFeatureFlagsStore.getState().setFlag('express_checkout_flow', true);
    renderWithProviders(<CartSheet />);

    await user.click(screen.getByRole('button', { name: 'Pago express' }));

    const dialog = within(await screen.findByRole('dialog', { name: 'Pago express' }));
    expect(dialog.getByText('Visa •••• 4242')).toBeInTheDocument();
    expect(dialog.getAllByRole('definition').at(-1)).toHaveTextContent('$43.99');
    expect(screen.getByTestId('location').textContent).toBe('/');
    expect(events()[0]).toMatchObject({ type: 'checkout_started', payload: { flow: 'express' } });

    await user.click(dialog.getByRole('button', { name: 'Pagar ahora' }));

    expect(useCartStore.getState().items).toEqual([]);
    expect(useCartDrawerStore.getState().isOpen).toBe(false);
    expect(events()[0]).toMatchObject({
      type: 'checkout_completed',
      payload: { flow: 'express', itemCount: 3, total: 43.99 },
    });
    expect(sileo.success).toHaveBeenCalledOnce();
    expect(screen.getByTestId('location').textContent).toBe('/');
  });
});

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it } from 'vitest';
import { useCartStore } from '@/entities/cart';
import { makeProduct } from '@/shared/lib/testing/products';
import { useCartDrawerStore } from '../model/store';
import { CartButton } from './CartButton';

beforeEach(() => {
  localStorage.clear();
  useCartStore.setState({ items: [] });
  useCartDrawerStore.setState({ isOpen: false });
});

it('con el carrito vacío no muestra contador', () => {
  render(<CartButton />);

  expect(screen.getByRole('button', { name: 'Abrir carrito, 0 artículos' })).toHaveTextContent('');
});

it('muestra el total de unidades y abre el carrito', async () => {
  const user = userEvent.setup();
  useCartStore.setState({
    items: [
      { product: makeProduct({ id: 1 }), quantity: 2 },
      { product: makeProduct({ id: 2 }), quantity: 1 },
    ],
  });
  render(<CartButton />);

  const button = screen.getByRole('button', { name: 'Abrir carrito, 3 artículos' });
  expect(button).toHaveTextContent('3');

  await user.click(button);

  expect(useCartDrawerStore.getState().isOpen).toBe(true);
});

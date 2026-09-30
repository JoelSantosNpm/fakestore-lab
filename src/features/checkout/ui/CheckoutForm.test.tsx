import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAnalyticsStore } from '@/entities/analytics';
import { useCartStore } from '@/entities/cart';
import { makeProduct } from '@/shared/lib/testing/products';
import { CheckoutForm } from './CheckoutForm';

vi.mock('sileo', () => ({ sileo: { success: vi.fn() } }));

const fill = async (user: ReturnType<typeof userEvent.setup>, values: Record<string, string>) => {
  for (const [label, value] of Object.entries(values)) {
    await user.type(screen.getByLabelText(label), value);
  }
};

const validValues = {
  Nombre: 'Ada Lovelace',
  Email: 'ada@example.com',
  Dirección: 'Calle Mayor 1',
  Ciudad: 'Madrid',
  'Código postal': '28013',
  'Número de tarjeta': '4242 4242 4242 4242',
  Caducidad: '12/99',
  CVC: '123',
};

beforeEach(() => {
  localStorage.clear();
  useAnalyticsStore.setState({ events: [] });
  useCartStore.setState({ items: [{ product: makeProduct(), quantity: 1 }] });
});

describe('CheckoutForm', () => {
  it('enviarlo vacío muestra los errores y no completa la compra', async () => {
    const user = userEvent.setup();
    const onCompleted = vi.fn();
    render(<CheckoutForm onCompleted={onCompleted} />);

    await user.click(screen.getByRole('button', { name: 'Confirmar compra' }));

    expect(await screen.findByText('Introduce tu nombre completo')).toBeInTheDocument();
    expect(screen.getByText('Número de tarjeta no válido')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInvalid();
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Introduce un email válido');
    expect(onCompleted).not.toHaveBeenCalled();
    expect(useCartStore.getState().items).toHaveLength(1);
  });

  it('una tarjeta que no pasa Luhn bloquea el envío', async () => {
    const user = userEvent.setup();
    const onCompleted = vi.fn();
    render(<CheckoutForm onCompleted={onCompleted} />);

    await fill(user, { ...validValues, 'Número de tarjeta': '4242 4242 4242 4241' });
    await user.click(screen.getByRole('button', { name: 'Confirmar compra' }));

    expect(await screen.findByText('Número de tarjeta no válido')).toBeInTheDocument();
    expect(onCompleted).not.toHaveBeenCalled();
  });

  it('con datos válidos completa la compra', async () => {
    const user = userEvent.setup();
    const onCompleted = vi.fn();
    render(<CheckoutForm onCompleted={onCompleted} />);

    await fill(user, validValues);
    await user.click(screen.getByRole('button', { name: 'Confirmar compra' }));

    await vi.waitFor(() => expect(onCompleted).toHaveBeenCalledOnce());
    expect(useCartStore.getState().items).toEqual([]);
    expect(useAnalyticsStore.getState().events[0]).toMatchObject({
      type: 'checkout_completed',
      payload: { flow: 'standard' },
    });
  });
});

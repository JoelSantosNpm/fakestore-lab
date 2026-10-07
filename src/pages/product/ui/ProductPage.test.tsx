import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { useCartStore } from '@/entities/cart';
import { API_BASE_URL } from '@/shared/config/api';
import { makeProduct } from '@/shared/lib/testing/products';
import { renderWithProviders } from '@/shared/lib/testing/render';
import { server } from '@/shared/lib/testing/server';
import { ProductPage } from './ProductPage';

const product = makeProduct({ id: 5, title: 'Pulsera de oro', price: 695, category: 'jewelery' });

const renderPage = (route: string) =>
  renderWithProviders(<ProductPage />, { route, path: '/products/:id' });

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  useCartStore.setState({ items: [] });
});

describe('ProductPage', () => {
  it('muestra el detalle del producto y permite añadirlo al carrito', async () => {
    const user = userEvent.setup();
    server.use(http.get(`${API_BASE_URL}/products/5`, () => HttpResponse.json(product)));
    renderPage('/products/5');

    expect(screen.getByRole('status', { name: 'Cargando producto' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 1, name: 'Pulsera de oro' })).toBeVisible();
    expect(screen.getByText('$695.00')).toBeInTheDocument();
    expect(screen.getByText('Descripción del producto 5')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Pulsera de oro' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Añadir al carrito' }));

    expect(useCartStore.getState().items).toEqual([{ product, quantity: 1 }]);
  });

  it('muestra un error si la API falla', async () => {
    server.use(
      http.get(`${API_BASE_URL}/products/5`, () => new HttpResponse(null, { status: 500 })),
    );
    renderPage('/products/5');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se ha podido cargar el producto',
    );
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('con un id no numérico no llama a la API', () => {
    renderPage('/products/abc');

    expect(screen.getByRole('alert')).toHaveTextContent('No se ha podido cargar el producto');
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();
  });
});

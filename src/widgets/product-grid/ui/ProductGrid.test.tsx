import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { useAnalyticsStore } from '@/entities/analytics';
import { useCartStore } from '@/entities/cart';
import { useFeatureFlagsStore } from '@/entities/feature-flags';
import { CatalogControls, SearchInput, useViewStore } from '@/features/catalog-filters';
import { API_BASE_URL } from '@/shared/config/api';
import { makeProduct } from '@/shared/lib/testing/products';
import { renderWithProviders } from '@/shared/lib/testing/render';
import { server } from '@/shared/lib/testing/server';
import { ProductGrid } from './ProductGrid';

const catalog = [
  makeProduct({ id: 1, title: 'Mochila', price: 110, category: "men's clothing" }),
  makeProduct({ id: 2, title: 'Camiseta', price: 22, rating: { rate: 4.1, count: 259 } }),
  makeProduct({ id: 3, title: 'Pulsera de oro', price: 695, category: 'jewelery' }),
  ...Array.from({ length: 9 }, (_, index) =>
    makeProduct({ id: index + 4, title: `Monitor ${index + 4}`, price: 200 + index }),
  ),
];

const mockCatalog = (products = catalog) =>
  server.use(http.get(`${API_BASE_URL}/products`, () => HttpResponse.json(products)));

const renderCatalog = (route = '/') =>
  renderWithProviders(
    <>
      <SearchInput />
      <CatalogControls />
      <ProductGrid />
    </>,
    { route },
  );

const productTitles = async () => {
  const list = await screen.findByRole('list', { name: 'Productos' });
  return within(list)
    .getAllByRole('heading', { level: 2 })
    .map((heading) => heading.textContent);
};
const location = () => screen.getByTestId('location').textContent;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  useViewStore.setState({ viewMode: 'grid' });
  useCartStore.setState({ items: [] });
  useAnalyticsStore.setState({ events: [] });
  useFeatureFlagsStore.setState({
    flags: { shipping_banner_enabled: true, express_checkout_flow: false },
    experiments: { cta_button_color: { variant: 'green', source: 'assigned' } },
  });
});

describe('ProductGrid', () => {
  it('muestra el estado de carga y después la primera página del catálogo', async () => {
    mockCatalog();
    renderCatalog();

    expect(screen.getByRole('status', { name: 'Cargando productos' })).toBeInTheDocument();

    expect(await productTitles()).toHaveLength(8);
    expect(screen.getByText('12 productos')).toBeInTheDocument();
    expect(screen.getByText('Página 1 de 2')).toBeInTheDocument();
  });

  it('muestra el error y permite reintentar', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${API_BASE_URL}/products`, () => new HttpResponse(null, { status: 500 }), {
        once: true,
      }),
    );
    renderCatalog();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se ha podido cargar el catálogo',
    );

    mockCatalog();
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await productTitles()).toHaveLength(8);
  });

  it('filtra por categoría y lo refleja en la URL', async () => {
    const user = userEvent.setup();
    mockCatalog();
    renderCatalog();
    await productTitles();

    await user.click(screen.getByRole('button', { name: 'Joyería' }));

    expect(await productTitles()).toEqual(['Pulsera de oro']);
    expect(screen.getByRole('button', { name: 'Joyería' })).toHaveAttribute('aria-pressed', 'true');
    expect(location()).toBe('/?category=jewelery');
  });

  it('ordena por precio', async () => {
    const user = userEvent.setup();
    mockCatalog();
    renderCatalog();
    await productTitles();

    await user.selectOptions(screen.getByRole('combobox', { name: 'Ordenar por' }), 'price-asc');

    expect((await productTitles()).slice(0, 2)).toEqual(['Camiseta', 'Mochila']);
    expect(location()).toBe('/?sort=price-asc');
  });

  it('pagina, y cambiar de filtro vuelve a la primera página', async () => {
    const user = userEvent.setup();
    mockCatalog();
    renderCatalog();
    await productTitles();

    await user.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(await productTitles()).toHaveLength(4);
    expect(screen.getByText('Página 2 de 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled();

    await user.selectOptions(screen.getByRole('combobox', { name: 'Productos por página' }), 'all');

    expect(await productTitles()).toHaveLength(12);
    expect(screen.queryByRole('navigation', { name: 'Paginación' })).not.toBeInTheDocument();
    expect(location()).toBe('/?perPage=all');
  });

  it('lee los filtros de la URL inicial', async () => {
    mockCatalog();
    renderCatalog('/?category=jewelery&q=oro');

    expect(await productTitles()).toEqual(['Pulsera de oro']);
    expect(screen.getByRole('searchbox', { name: 'Buscar productos' })).toHaveValue('oro');
  });

  it('el buscador filtra por título tras el debounce', async () => {
    const user = userEvent.setup();
    mockCatalog();
    renderCatalog();
    await productTitles();

    await user.type(screen.getByRole('searchbox', { name: 'Buscar productos' }), 'camis');

    expect(await screen.findByText('1 producto')).toBeInTheDocument();
    expect(await productTitles()).toEqual(['Camiseta']);
    expect(location()).toBe('/?q=camis');
  });

  it('sin resultados ofrece limpiar los filtros', async () => {
    const user = userEvent.setup();
    mockCatalog();
    renderCatalog('/?q=inexistente&category=jewelery');

    expect(await screen.findByText(/No hay productos que coincidan/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }));

    expect(await productTitles()).toHaveLength(8);
    expect(location()).toBe('/');
    expect(screen.getByRole('searchbox', { name: 'Buscar productos' })).toHaveValue('');
  });

  it('alterna entre cuadrícula y lista mostrando la descripción en lista', async () => {
    const user = userEvent.setup();
    mockCatalog();
    renderCatalog();
    await productTitles();
    expect(screen.queryByText('Descripción del producto 1')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Vista en lista' }));

    expect(screen.getByText('Descripción del producto 1')).toBeInTheDocument();
    expect(screen.getAllByText('En stock')).toHaveLength(8);
    expect(useViewStore.getState().viewMode).toBe('list');
  });

  it('el CTA usa la variante del experimento, añade al carrito y emite los eventos', async () => {
    const user = userEvent.setup();
    mockCatalog();
    renderCatalog();
    const list = await screen.findByRole('list', { name: 'Productos' });
    const [firstCta] = within(list).getAllByRole('button', { name: 'Añadir al carrito' });

    expect(firstCta).toHaveAttribute('data-variant', 'green');
    expect(firstCta).toHaveClass('bg-emerald-700');

    await user.click(firstCta);
    await user.click(firstCta);

    expect(useCartStore.getState().items).toEqual([{ product: catalog[0], quantity: 2 }]);
    const types = useAnalyticsStore.getState().events.map((event) => event.type);
    expect(types).toEqual(['add_to_cart', 'add_to_cart', 'experiment_exposure']);
  });

  it('abrir un producto emite product_clicked y navega a su detalle', async () => {
    const user = userEvent.setup();
    mockCatalog();
    renderCatalog();
    await productTitles();

    await user.click(screen.getByRole('link', { name: 'Camiseta' }));

    expect(location()).toBe('/products/2');
    expect(useAnalyticsStore.getState().events[0]).toMatchObject({
      type: 'product_clicked',
      payload: { productId: 2, title: 'Camiseta' },
    });
  });
});

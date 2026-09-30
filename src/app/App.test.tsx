import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it } from 'vitest';
import { useAnalyticsStore } from '@/entities/analytics';
import { useDevToolsStore } from '@/features/toggle-devtools';
import { App } from './App';

beforeEach(() => {
  useDevToolsStore.setState({ isOpen: false });
});

it('renderiza la cabecera y el catálogo en la ruta raíz', () => {
  render(<App />);

  expect(screen.getByRole('link', { name: /FakeStore Labs/ })).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1, name: 'Catálogo' })).toBeInTheDocument();
});

it('registra el page_view de la carga inicial', () => {
  render(<App />);

  expect(useAnalyticsStore.getState().events).toContainEqual(
    expect.objectContaining({ type: 'page_view', payload: { path: '/' } }),
  );
});

it('el botón de la cabecera abre el panel de DevTools', async () => {
  const user = userEvent.setup();
  render(<App />);

  expect(screen.queryByRole('complementary', { name: 'DevTools' })).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Abrir DevTools' }));

  expect(screen.getByRole('complementary', { name: 'DevTools' })).toBeInTheDocument();
});

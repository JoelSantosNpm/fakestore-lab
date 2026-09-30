import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { App } from './App';

it('renderiza el título de la tienda', () => {
  render(<App />);

  expect(screen.getByRole('heading', { name: 'FakeStore Labs' })).toBeInTheDocument();
});

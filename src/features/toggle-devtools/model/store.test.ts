import { beforeEach, expect, it } from 'vitest';
import { useDevToolsStore } from './store';

beforeEach(() => {
  useDevToolsStore.setState({ isOpen: false });
});

it('toggle abre y cierra el panel', () => {
  useDevToolsStore.getState().toggle();
  expect(useDevToolsStore.getState().isOpen).toBe(true);

  useDevToolsStore.getState().toggle();
  expect(useDevToolsStore.getState().isOpen).toBe(false);
});

it('close lo cierra', () => {
  useDevToolsStore.setState({ isOpen: true });

  useDevToolsStore.getState().close();

  expect(useDevToolsStore.getState().isOpen).toBe(false);
});

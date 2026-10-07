import { beforeEach, describe, expect, it } from 'vitest';
import { applyTheme, initThemeSync, useThemeStore } from './store';

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = '';
  useThemeStore.setState({ theme: 'light' });
});

describe('useThemeStore', () => {
  it('toggleTheme alterna entre claro y oscuro', () => {
    useThemeStore.getState().toggleTheme();
    expect(useThemeStore.getState().theme).toBe('dark');

    useThemeStore.getState().toggleTheme();
    expect(useThemeStore.getState().theme).toBe('light');
  });

  it('rehidrata el tema guardado', async () => {
    localStorage.setItem(
      'fakestore-labs:theme',
      JSON.stringify({ state: { theme: 'dark' }, version: 1 }),
    );

    await useThemeStore.persist.rehydrate();

    expect(useThemeStore.getState().theme).toBe('dark');
  });

  it('descarta un tema desconocido', async () => {
    localStorage.setItem(
      'fakestore-labs:theme',
      JSON.stringify({ state: { theme: 'sepia' }, version: 1 }),
    );

    await useThemeStore.persist.rehydrate();

    expect(useThemeStore.getState().theme).toBe('light');
  });
});

describe('applyTheme', () => {
  it('pone y quita la clase .dark en <html>', () => {
    applyTheme('dark');
    expect(document.documentElement).toHaveClass('dark');

    applyTheme('light');
    expect(document.documentElement).not.toHaveClass('dark');
  });
});

describe('initThemeSync', () => {
  it('aplica el tema actual y sigue los cambios hasta desuscribirse', () => {
    useThemeStore.setState({ theme: 'dark' });

    const unsubscribe = initThemeSync();
    expect(document.documentElement).toHaveClass('dark');

    useThemeStore.getState().toggleTheme();
    expect(document.documentElement).not.toHaveClass('dark');

    unsubscribe();
    useThemeStore.getState().toggleTheme();
    expect(document.documentElement).not.toHaveClass('dark');
  });
});

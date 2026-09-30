import { beforeEach, expect, it } from 'vitest';
import { useViewStore } from './view-store';

const persist = (viewMode: string) =>
  localStorage.setItem(
    'fakestore-labs:catalog-view',
    JSON.stringify({ state: { viewMode }, version: 1 }),
  );

beforeEach(() => {
  localStorage.clear();
  useViewStore.setState({ viewMode: 'grid' });
});

it('setViewMode cambia el layout', () => {
  useViewStore.getState().setViewMode('list');

  expect(useViewStore.getState().viewMode).toBe('list');
});

it('rehidrata el layout guardado', async () => {
  persist('list');

  await useViewStore.persist.rehydrate();

  expect(useViewStore.getState().viewMode).toBe('list');
});

it('descarta un layout desconocido', async () => {
  persist('masonry');

  await useViewStore.persist.rehydrate();

  expect(useViewStore.getState().viewMode).toBe('grid');
});

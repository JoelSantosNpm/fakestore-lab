import { z } from 'zod';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { mergeValidated } from '@/shared/lib/persist';

export const ThemeEnum = z.enum(['light', 'dark']);
export type Theme = z.infer<typeof ThemeEnum>;

const PersistedThemeSchema = z.object({ theme: ThemeEnum });

type ThemeState = {
  theme: Theme;
  toggleTheme: () => void;
};

const systemTheme = (): Theme =>
  window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

/** Refleja el tema en `<html>` con la clase `.dark` que usan los tokens de Tailwind/Shadcn. */
export function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      theme: systemTheme(),
      toggleTheme: () => set(({ theme }) => ({ theme: theme === 'dark' ? 'light' : 'dark' })),
    }),
    {
      name: 'fakestore-labs:theme',
      version: 1,
      partialize: ({ theme }) => ({ theme }),
      merge: mergeValidated(PersistedThemeSchema),
    },
  ),
);

/** Aplica el tema actual a `<html>` y lo mantiene sincronizado con el store. */
export function initThemeSync() {
  applyTheme(useThemeStore.getState().theme);
  return useThemeStore.subscribe(({ theme }) => applyTheme(theme));
}

import { z } from 'zod';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { mergeValidated } from '@/shared/lib/persist';

export const ViewModeEnum = z.enum(['grid', 'list']);
export type ViewMode = z.infer<typeof ViewModeEnum>;

type ViewState = {
  viewMode: ViewMode;
  setViewMode: (viewMode: ViewMode) => void;
};

export const useViewStore = create<ViewState>()(
  persist(
    (set) => ({
      viewMode: 'grid',
      setViewMode: (viewMode) => set({ viewMode }),
    }),
    {
      name: 'fakestore-labs:catalog-view',
      version: 1,
      partialize: ({ viewMode }) => ({ viewMode }),
      merge: mergeValidated(z.object({ viewMode: ViewModeEnum })),
    },
  ),
);

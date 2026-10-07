import { z } from 'zod';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { getActiveFlags, useFeatureFlagsStore } from '@/entities/feature-flags/@x/analytics';
import { mergeValidated } from '@/shared/lib/persist';
import { AnalyticsEventSchema, type AnalyticsEvent, type AnalyticsEventType } from './schema';

export const MAX_EVENTS = 200;

const PersistedAnalyticsSchema = z.object({ events: AnalyticsEventSchema.array() });

type AnalyticsState = {
  /** Más reciente primero. */
  events: AnalyticsEvent[];
  track: (type: AnalyticsEventType, payload?: AnalyticsEvent['payload']) => void;
  reset: () => void;
};

export const useAnalyticsStore = create<AnalyticsState>()(
  persist(
    (set) => ({
      events: [],
      track: (type, payload) => {
        const event: AnalyticsEvent = {
          id: crypto.randomUUID(),
          type,
          timestamp: Date.now(),
          ...(payload && { payload }),
          activeFlags: getActiveFlags(useFeatureFlagsStore.getState()),
        };
        set(({ events }) => ({ events: [event, ...events].slice(0, MAX_EVENTS) }));
      },
      reset: () => set({ events: [] }),
    }),
    {
      name: 'fakestore-labs:analytics',
      version: 1,
      partialize: ({ events }) => ({ events }),
      merge: mergeValidated(PersistedAnalyticsSchema),
    },
  ),
);

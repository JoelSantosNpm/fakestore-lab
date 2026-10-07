import { create } from 'zustand';

type DevToolsState = {
  isOpen: boolean;
  toggle: () => void;
  close: () => void;
};

export const useDevToolsStore = create<DevToolsState>()((set) => ({
  isOpen: false,
  toggle: () => set(({ isOpen }) => ({ isOpen: !isOpen })),
  close: () => set({ isOpen: false }),
}));

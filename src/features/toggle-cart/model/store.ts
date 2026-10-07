import { create } from 'zustand';

type CartDrawerState = {
  isOpen: boolean;
  setOpen: (isOpen: boolean) => void;
};

export const useCartDrawerStore = create<CartDrawerState>()((set) => ({
  isOpen: false,
  setOpen: (isOpen) => set({ isOpen }),
}));

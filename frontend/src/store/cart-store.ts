"use client";

import { create } from "zustand";

export interface CustomCartItem {
  id: string;
  title: string;
  detail: string;
  size: string;
  price: number;
  image: string;
}

interface CartState {
  items: CustomCartItem[];
  isOpen: boolean;
  addCustomDesign: (item: Omit<CustomCartItem, "id">) => void;
  removeItem: (id: string) => void;
  closeCart: () => void;
  openCart: () => void;
}

export const useCartStore = create<CartState>((set) => ({
  items: [],
  isOpen: false,
  addCustomDesign: (item) =>
    set((state) => ({
      items: [...state.items, { ...item, id: crypto.randomUUID() }],
      isOpen: true,
    })),
  removeItem: (id) =>
    set((state) => ({
      items: state.items.filter((item) => item.id !== id),
    })),
  closeCart: () => set({ isOpen: false }),
  openCart: () => set({ isOpen: true }),
}));

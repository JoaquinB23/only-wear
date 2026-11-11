"use client";

import { create } from "zustand";

export type CartItemKind = "CATALOGO" | "PERSONALIZADO";

export interface CustomDesign {
  image: string;
  positionX: number;
  positionY: number;
  scale: number;
}

export interface CartItem {
  id: string;
  kind: CartItemKind;
  title: string;
  detail?: string;
  size: string;
  price: number;
  quantity: number;
  image?: string;
  /** Talle del catálogo que se envía al backend al hacer checkout. */
  talleProductoId?: string;
  /** Diseño ya creado en el backend para ítems PERSONALIZADO. */
  disenioPersonalizadoId?: string;
  /** Metadatos del diseño del personalizador (vista previa local). */
  design?: CustomDesign;
}

type NewCartItem = Omit<CartItem, "id" | "quantity"> & { quantity?: number };

interface CartState {
  items: CartItem[];
  isOpen: boolean;
  addItem: (item: NewCartItem) => void;
  addCustomDesign: (item: Omit<CartItem, "id" | "kind" | "quantity">) => void;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, delta: number) => void;
  clearCart: () => void;
  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;
  totalItems: () => number;
  totalPrice: () => number;
}

function newId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  isOpen: false,

  addItem: (item) =>
    set((state) => {
      const quantity = item.quantity ?? 1;
      const mergeable =
        item.kind === "CATALOGO" && item.talleProductoId
          ? state.items.find(
              (current) =>
                current.kind === "CATALOGO" &&
                current.talleProductoId === item.talleProductoId,
            )
          : undefined;

      if (mergeable) {
        return {
          items: state.items.map((current) =>
            current.id === mergeable.id
              ? { ...current, quantity: current.quantity + quantity }
              : current,
          ),
          isOpen: true,
        };
      }

      return {
        items: [...state.items, { ...item, id: newId(), quantity }],
        isOpen: true,
      };
    }),

  addCustomDesign: (item) =>
    set((state) => ({
      items: [
        ...state.items,
        { ...item, kind: "PERSONALIZADO", id: newId(), quantity: 1 },
      ],
      isOpen: true,
    })),

  removeItem: (id) =>
    set((state) => ({
      items: state.items.filter((item) => item.id !== id),
    })),

  updateQuantity: (id, delta) =>
    set((state) => ({
      items: state.items
        .map((item) =>
          item.id === id
            ? { ...item, quantity: Math.max(1, item.quantity + delta) }
            : item,
        )
        .filter((item) => item.quantity > 0),
    })),

  clearCart: () => set({ items: [], isOpen: false }),
  openCart: () => set({ isOpen: true }),
  closeCart: () => set({ isOpen: false }),
  toggleCart: () => set((state) => ({ isOpen: !state.isOpen })),

  totalItems: () => get().items.reduce((sum, item) => sum + item.quantity, 0),
  totalPrice: () => get().items.reduce((sum, item) => sum + item.price * item.quantity, 0),
}));

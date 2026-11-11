"use client";

import { create } from "zustand";
import {
  createJSONStorage,
  persist,
  type StateStorage,
} from "zustand/middleware";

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

export const CART_STORAGE_KEY = "onlywear_cart";
// v1: primera versión persistida. Si cambia la forma de CartItem, subir el
// número y agregar la conversión en migrateCartState.
export const CART_STORAGE_VERSION = 1;

interface PersistedCart {
  items: CartItem[];
}

interface CartState {
  items: CartItem[];
  isOpen: boolean;
  addItem: (item: NewCartItem) => void;
  addCustomDesign: (item: Omit<CartItem, "id" | "kind" | "quantity">) => void;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, delta: number) => void;
  /** Reemplaza solo los ítems que ya fueron revalidados contra la API. */
  replaceValidatedItems: (validatedIds: string[], nextItems: CartItem[]) => void;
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

/**
 * Adaptador con try/catch: localStorage puede fallar por cuota, modo privado o
 * políticas del navegador. En ese caso se usa memoria para no romper la app.
 */
const memoryFallback = new Map<string, string>();

const memoryStorage: StateStorage = {
  getItem: (name) => memoryFallback.get(name) ?? null,
  setItem: (name, value) => {
    memoryFallback.set(name, value);
  },
  removeItem: (name) => {
    memoryFallback.delete(name);
  },
};

export const cartStorage: StateStorage = {
  getItem: (name) => {
    try {
      if (typeof window === "undefined") return memoryStorage.getItem(name);
      return window.localStorage.getItem(name);
    } catch {
      return memoryStorage.getItem(name);
    }
  },
  setItem: (name, value) => {
    try {
      if (typeof window === "undefined") {
        memoryStorage.setItem(name, value);
        return;
      }
      window.localStorage.setItem(name, value);
    } catch {
      memoryStorage.setItem(name, value);
    }
  },
  removeItem: (name) => {
    try {
      if (typeof window === "undefined") {
        memoryStorage.removeItem(name);
        return;
      }
      window.localStorage.removeItem(name);
    } catch {
      memoryStorage.removeItem(name);
    }
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isValidCartItem(value: unknown): value is CartItem {
  if (!isRecord(value)) return false;
  const kind = value.kind;
  return (
    typeof value.id === "string" &&
    value.id.length > 0 &&
    (kind === "CATALOGO" || kind === "PERSONALIZADO") &&
    typeof value.title === "string" &&
    typeof value.size === "string" &&
    typeof value.price === "number" &&
    Number.isFinite(value.price) &&
    value.price >= 0 &&
    typeof value.quantity === "number" &&
    Number.isFinite(value.quantity) &&
    value.quantity >= 1
  );
}

/**
 * Migración del estado persistido. Cualquier versión desconocida o con forma
 * inválida se descarta para no arrastrar datos rotos al carrito.
 */
export function migrateCartState(
  persistedState: unknown,
  version: number,
): PersistedCart {
  if (version > CART_STORAGE_VERSION) return { items: [] };
  if (!isRecord(persistedState) || !Array.isArray(persistedState.items)) {
    return { items: [] };
  }

  return {
    items: persistedState.items
      .filter(isValidCartItem)
      .map((item) => ({ ...item, quantity: Math.max(1, Math.floor(item.quantity)) })),
  };
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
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

      replaceValidatedItems: (validatedIds, nextItems) =>
        set((state) => {
          const validated = new Set(validatedIds);
          const untouched = state.items.filter((item) => !validated.has(item.id));
          return { items: [...nextItems, ...untouched] };
        }),

      clearCart: () => set({ items: [], isOpen: false }),
      openCart: () => set({ isOpen: true }),
      closeCart: () => set({ isOpen: false }),
      toggleCart: () => set((state) => ({ isOpen: !state.isOpen })),

      totalItems: () => get().items.reduce((sum, item) => sum + item.quantity, 0),
      totalPrice: () =>
        get().items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    }),
    {
      name: CART_STORAGE_KEY,
      version: CART_STORAGE_VERSION,
      storage: createJSONStorage(() => cartStorage),
      // isOpen es estado de UI: no se persiste ni se restaura entre visitas.
      partialize: (state) => ({ items: state.items }),
      migrate: migrateCartState,
    },
  ),
);

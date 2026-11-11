import { describe, expect, it } from "vitest";
import { reconcileCartItems } from "@/lib/cart-revalidation";
import type { CartItem } from "@/store/cart-store";
import type { DisenioPersonalizado, Producto } from "@/types";

function product(overrides: Partial<Producto> = {}): Producto {
  return {
    id: "producto-1",
    nombre: "Remera Esencial",
    descripcion: "Algodón",
    visible: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    talles: [
      { id: "talle-1", talle: "M", precio: 24900, stock: 5 },
      { id: "talle-2", talle: "L", precio: 25900, stock: 0 },
    ],
    ...overrides,
  };
}

function catalogItem(overrides: Partial<CartItem> = {}): CartItem {
  return {
    id: "item-1",
    kind: "CATALOGO",
    title: "Remera Esencial",
    size: "M",
    price: 24900,
    quantity: 1,
    talleProductoId: "talle-1",
    ...overrides,
  };
}

function design(overrides: Partial<DisenioPersonalizado> = {}): DisenioPersonalizado {
  return {
    id: "disenio-1",
    usuarioId: "usuario-1",
    imagenUrl: "https://example.com/estampa.png",
    posicionX: 50,
    posicionY: 40,
    escala: 1,
    talle: "M",
    precio: 24900,
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function personalizedItem(overrides: Partial<CartItem> = {}): CartItem {
  return {
    id: "item-personalizado",
    kind: "PERSONALIZADO",
    title: "Remera personalizada",
    size: "M",
    price: 24900,
    quantity: 1,
    disenioPersonalizadoId: "disenio-1",
    ...overrides,
  };
}

describe("reconcileCartItems", () => {
  it("conserva un ítem vigente sin avisos", () => {
    const result = reconcileCartItems([catalogItem()], {
      products: [product()],
      prices: [],
      designs: new Map(),
    });

    expect(result.items).toHaveLength(1);
    expect(result.messages).toEqual([]);
    expect(result.items[0]?.price).toBe(24900);
  });

  it("quita un producto que ya no existe en el catálogo", () => {
    const result = reconcileCartItems([catalogItem({ talleProductoId: "talle-viejo" })], {
      products: [product()],
      prices: [],
      designs: new Map(),
    });

    expect(result.items).toEqual([]);
    expect(result.messages[0]).toContain("ya no está en el catálogo");
  });

  it("quita un producto sin stock", () => {
    const result = reconcileCartItems([catalogItem({ talleProductoId: "talle-2" })], {
      products: [product()],
      prices: [],
      designs: new Map(),
    });

    expect(result.items).toEqual([]);
    expect(result.messages[0]).toContain("sin stock");
  });

  it("actualiza el precio y avisa al usuario", () => {
    const result = reconcileCartItems([catalogItem({ price: 20000 })], {
      products: [product()],
      prices: [],
      designs: new Map(),
    });

    expect(result.items[0]?.price).toBe(24900);
    expect(result.messages.join(" ")).toContain("Actualizamos el precio");
  });

  it("ajusta la cantidad al stock disponible", () => {
    const result = reconcileCartItems([catalogItem({ quantity: 9 })], {
      products: [product()],
      prices: [],
      designs: new Map(),
    });

    expect(result.items[0]?.quantity).toBe(5);
    expect(result.messages.join(" ")).toContain("stock disponible");
  });

  it("conserva el carrito si la API del catálogo no respondió", () => {
    const result = reconcileCartItems([catalogItem({ price: 20000 })], {
      products: null,
      prices: null,
      designs: new Map(),
    });

    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.price).toBe(20000);
    expect(result.messages).toEqual([]);
  });

  it("quita un diseño que el backend informa como inexistente", () => {
    const result = reconcileCartItems([personalizedItem()], {
      products: [],
      prices: [],
      designs: new Map([["disenio-1", "missing"]]),
    });

    expect(result.items).toEqual([]);
    expect(result.messages[0]).toContain("diseño ya no está disponible");
  });

  it("conserva el diseño si no se pudo verificar (sin sesión o error de red)", () => {
    const result = reconcileCartItems([personalizedItem()], {
      products: [],
      prices: null,
      designs: new Map([["disenio-1", "unknown"]]),
    });

    expect(result.items).toHaveLength(1);
    expect(result.messages).toEqual([]);
  });

  it("actualiza el precio personalizado con la lista vigente del servidor", () => {
    const result = reconcileCartItems([personalizedItem({ price: 20000 })], {
      products: [],
      prices: [
        { talle: "M", precio: 26900, updatedAt: "2026-01-01T00:00:00.000Z" },
      ],
      designs: new Map([["disenio-1", design()]]),
    });

    expect(result.items[0]?.price).toBe(26900);
    expect(result.messages.join(" ")).toContain("Actualizamos el precio");
  });

  it("mantiene el precio del diseño si la lista de precios no respondió", () => {
    const result = reconcileCartItems([personalizedItem({ price: 26000 })], {
      products: [],
      prices: null,
      designs: new Map([["disenio-1", design({ precio: 24900 })]]),
    });

    expect(result.items[0]?.price).toBe(24900);
  });
});

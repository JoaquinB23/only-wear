import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CART_STORAGE_KEY,
  CART_STORAGE_VERSION,
  cartStorage,
  migrateCartState,
  useCartStore,
  type CartItem,
} from "@/store/cart-store";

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

describe("cart store", () => {
  beforeEach(() => {
    window.localStorage.clear();
    useCartStore.setState({ items: [], isOpen: false });
  });

  it("fusiona ítems de catálogo del mismo talle", () => {
    const store = useCartStore.getState();
    store.addItem(catalogItem());
    useCartStore.getState().addItem(catalogItem());

    const items = useCartStore.getState().items;
    expect(items).toHaveLength(1);
    expect(items[0]?.quantity).toBe(2);
  });

  it("agrega diseños personalizados como ítems separados", () => {
    useCartStore.getState().addCustomDesign({
      title: "Remera personalizada",
      size: "L",
      price: 25900,
      disenioPersonalizadoId: "disenio-1",
    });
    useCartStore.getState().addCustomDesign({
      title: "Remera personalizada",
      size: "L",
      price: 25900,
      disenioPersonalizadoId: "disenio-2",
    });

    const items = useCartStore.getState().items;
    expect(items).toHaveLength(2);
    expect(items.every((item) => item.kind === "PERSONALIZADO")).toBe(true);
    expect(items.every((item) => item.quantity === 1)).toBe(true);
  });

  it("calcula cantidades y total sin bajar de 1 unidad", () => {
    const store = useCartStore.getState();
    store.addItem(catalogItem({ price: 100, quantity: 2 }));
    const id = useCartStore.getState().items[0]?.id ?? "";

    useCartStore.getState().updateQuantity(id, -10);
    expect(useCartStore.getState().items[0]?.quantity).toBe(1);

    useCartStore.getState().updateQuantity(id, 2);
    expect(useCartStore.getState().totalItems()).toBe(3);
    expect(useCartStore.getState().totalPrice()).toBe(300);
  });

  it("reemplaza solo los ítems revalidados y conserva el resto", () => {
    useCartStore.setState({
      items: [
        catalogItem({ id: "validado" }),
        catalogItem({ id: "nuevo", talleProductoId: "talle-2" }),
      ],
      isOpen: false,
    });

    useCartStore
      .getState()
      .replaceValidatedItems(["validado"], [catalogItem({ id: "validado", price: 30000 })]);

    const items = useCartStore.getState().items;
    expect(items.map((item) => item.id)).toEqual(["validado", "nuevo"]);
    expect(items[0]?.price).toBe(30000);
  });

  it("vacía el carrito al confirmar el pedido", () => {
    useCartStore.getState().addItem(catalogItem());
    expect(useCartStore.getState().items).toHaveLength(1);

    useCartStore.getState().clearCart();
    expect(useCartStore.getState().items).toHaveLength(0);
    expect(useCartStore.getState().isOpen).toBe(false);
  });

  it("persiste solo los ítems con versión 1", () => {
    useCartStore.getState().addItem(catalogItem());

    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw ?? "{}") as {
      version: number;
      state: Record<string, unknown>;
    };
    expect(parsed.version).toBe(CART_STORAGE_VERSION);
    expect(Array.isArray(parsed.state.items)).toBe(true);
    expect(parsed.state.isOpen).toBeUndefined();
    expect(useCartStore.persist.getOptions().version).toBe(CART_STORAGE_VERSION);
  });

  it("restaura el carrito desde localStorage al rehidratar", async () => {
    window.localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify({
        version: CART_STORAGE_VERSION,
        state: { items: [catalogItem()] },
      }),
    );

    await useCartStore.persist.rehydrate();

    expect(useCartStore.getState().items).toHaveLength(1);
    // isOpen no se persiste: queda cerrado hasta que el usuario lo abra.
    expect(useCartStore.getState().isOpen).toBe(false);
  });
});

describe("migrateCartState", () => {
  it("conserva ítems válidos y descarta los inválidos", () => {
    const migrated = migrateCartState(
      {
        items: [
          catalogItem(),
          { id: "roto", kind: "OTRO", title: "x", size: "M", price: 1, quantity: 1 },
          { id: "sin-precio", kind: "CATALOGO", title: "x", size: "M", quantity: 1 },
        ],
      },
      1,
    );

    expect(migrated.items).toHaveLength(1);
    expect(migrated.items[0]?.id).toBe("item-1");
  });

  it("normaliza cantidades decimales y descarta las menores a 1", () => {
    const migrated = migrateCartState(
      {
        items: [
          catalogItem({ quantity: 2.9 }),
          catalogItem({ id: "invalido", quantity: 0.4 }),
        ],
      },
      1,
    );

    expect(migrated.items.map((item) => item.quantity)).toEqual([2]);
  });

  it("descarta estados con versión futura o forma inválida", () => {
    expect(migrateCartState({ items: [catalogItem()] }, 2)).toEqual({ items: [] });
    expect(migrateCartState(null, 1)).toEqual({ items: [] });
    expect(migrateCartState({ items: "no-es-array" }, 1)).toEqual({ items: [] });
  });
});

describe("cartStorage", () => {
  it("sigue funcionando si localStorage está bloqueado", () => {
    const setItem = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("bloqueado");
      });
    const getItem = vi
      .spyOn(Storage.prototype, "getItem")
      .mockImplementation(() => {
        throw new Error("bloqueado");
      });

    expect(() => cartStorage.setItem("__ow_test__", '{"ok":true}')).not.toThrow();
    expect(cartStorage.getItem("__ow_test__")).toBe('{"ok":true}');

    setItem.mockRestore();
    getItem.mockRestore();
  });
});

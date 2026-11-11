import { ApiError, apiService, getToken } from "@/services/api";
import type { CartItem } from "@/store/cart-store";
import type { DisenioPersonalizado, PrecioPersonalizado, Producto } from "@/types";

const currency = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});

export interface CartRevalidationResult {
  items: CartItem[];
  /** Ids de los ítems que se consultaron; el resto se conserva sin tocar. */
  validatedIds: string[];
  /** Avisos para mostrarle al usuario. Vacío si no hubo cambios. */
  messages: string[];
}

export interface RevalidationSources {
  /** null cuando la API no respondió: no se puede verificar el catálogo. */
  products: Producto[] | null;
  prices: PrecioPersonalizado[] | null;
  /** "missing" = el diseño ya no existe; "unknown" = no se pudo verificar. */
  designs: Map<string, DisenioPersonalizado | "missing" | "unknown">;
}

/**
 * Compara el carrito persistido contra los datos vigentes del servidor.
 * Función pura para poder testearla sin red ni navegador.
 */
export function reconcileCartItems(
  items: CartItem[],
  { products, prices, designs }: RevalidationSources,
): CartRevalidationResult {
  const availableSizes = new Map<
    string,
    { product: Producto; size: Producto["talles"][number] }
  >();
  for (const product of products ?? []) {
    for (const size of product.talles) {
      availableSizes.set(size.id, { product, size });
    }
  }

  const messages: string[] = [];
  const nextItems: CartItem[] = [];

  for (const item of items) {
    if (item.kind === "CATALOGO") {
      // Sin respuesta del catálogo se conserva el ítem: no hay evidencia de
      // que haya cambiado y borrarlo sería peor que reintentar más tarde.
      if (!products) {
        nextItems.push(item);
        continue;
      }

      const match = item.talleProductoId
        ? availableSizes.get(item.talleProductoId)
        : undefined;

      if (!match) {
        messages.push(`Quitamos "${item.title}" porque ya no está en el catálogo.`);
        continue;
      }

      if (match.size.stock <= 0) {
        messages.push(`Quitamos "${item.title}" (talle ${match.size.talle}) porque se quedó sin stock.`);
        continue;
      }

      const nextPrice = Number(match.size.precio);
      const nextQuantity = Math.min(item.quantity, match.size.stock);
      const next: CartItem = {
        ...item,
        title: match.product.nombre,
        size: match.size.talle,
        price: nextPrice,
        quantity: nextQuantity,
      };
      if (match.product.imagenUrl) next.image = match.product.imagenUrl;

      if (nextPrice !== item.price) {
        messages.push(
          `Actualizamos el precio de "${next.title}" a ${currency.format(nextPrice)}.`,
        );
      }
      if (nextQuantity !== item.quantity) {
        messages.push(
          `Ajustamos la cantidad de "${next.title}" a ${nextQuantity} por stock disponible.`,
        );
      }

      nextItems.push(next);
      continue;
    }

    const designId = item.disenioPersonalizadoId;
    const design = designId ? designs.get(designId) : undefined;

    if (design === "missing") {
      messages.push(`Quitamos "${item.title}" porque el diseño ya no está disponible.`);
      continue;
    }

    // Sin sesión (o con un error de red) no se puede consultar el diseño:
    // se conserva y se vuelve a validar en el próximo login.
    if (!design || design === "unknown") {
      nextItems.push(item);
      continue;
    }

    const currentPrice = prices?.find((price) => price.talle === design.talle);
    const nextPrice = currentPrice ? Number(currentPrice.precio) : Number(design.precio);
    const next: CartItem = {
      ...item,
      size: design.talle,
      price: nextPrice,
    };

    if (nextPrice !== item.price) {
      messages.push(
        `Actualizamos el precio de "${next.title}" a ${currency.format(nextPrice)}.`,
      );
    }

    nextItems.push(next);
  }

  return {
    items: nextItems,
    validatedIds: items.map((item) => item.id),
    messages,
  };
}

/**
 * Consulta la API y reconcilia el carrito persistido. Si la red falla, el
 * carrito queda intacto: nunca se vacía por un error transitorio.
 */
export async function revalidateCart(items: CartItem[]): Promise<CartRevalidationResult> {
  if (items.length === 0) {
    return { items, validatedIds: [], messages: [] };
  }

  const [productsResult, pricesResult] = await Promise.allSettled([
    apiService.getProductos(),
    apiService.getPreciosPersonalizador(),
  ]);

  const designs = new Map<
    string,
    DisenioPersonalizado | "missing" | "unknown"
  >();

  if (getToken()) {
    const designIds = Array.from(
      new Set(
        items
          .filter((item) => item.kind === "PERSONALIZADO")
          .map((item) => item.disenioPersonalizadoId)
          .filter((id): id is string => Boolean(id)),
      ),
    );

    await Promise.all(
      designIds.map(async (id) => {
        try {
          designs.set(id, await apiService.getDisenio(id));
        } catch (error) {
          designs.set(
            id,
            error instanceof ApiError && error.status === 404 ? "missing" : "unknown",
          );
        }
      }),
    );
  }

  return reconcileCartItems(items, {
    products:
      productsResult.status === "fulfilled" ? productsResult.value : null,
    prices: pricesResult.status === "fulfilled" ? pricesResult.value : null,
    designs,
  });
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { revalidateCart } from "@/lib/cart-revalidation";
import { useCartStore } from "@/store/cart-store";

const currency = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});

export function SiteCart() {
  const items = useCartStore((state) => state.items);
  const isOpen = useCartStore((state) => state.isOpen);
  const openCart = useCartStore((state) => state.openCart);
  const closeCart = useCartStore((state) => state.closeCart);
  const removeItem = useCartStore((state) => state.removeItem);
  const updateQuantity = useCartStore((state) => state.updateQuantity);
  const replaceValidatedItems = useCartStore((state) => state.replaceValidatedItems);
  // El HTML del servidor siempre trae el carrito vacío. El contador recién se
  // muestra después de montar para no romper la hidratación con localStorage.
  const [isMounted, setIsMounted] = useState(false);
  const [syncNotice, setSyncNotice] = useState("");

  useEffect(() => {
    setIsMounted(true);
    let cancelled = false;

    async function syncPersistedCart(): Promise<void> {
      const persisted = useCartStore.getState().items;
      if (persisted.length === 0) return;

      const result = await revalidateCart(persisted);
      if (cancelled || result.messages.length === 0) return;

      // Si el usuario agregó o quitó algo mientras se validaba, ese ítem no se
      // toca: solo reemplazamos los que siguen en el carrito.
      const currentIds = new Set(useCartStore.getState().items.map((item) => item.id));
      const stillValidatedIds = new Set(
        result.validatedIds.filter((id) => currentIds.has(id)),
      );
      replaceValidatedItems(
        [...stillValidatedIds],
        result.items.filter((item) => stillValidatedIds.has(item.id)),
      );
      setSyncNotice(result.messages.join(" "));
    }

    if (useCartStore.persist.hasHydrated()) {
      void syncPersistedCart();
      return () => {
        cancelled = true;
      };
    }

    const unsubscribe = useCartStore.persist.onFinishHydration(() => {
      void syncPersistedCart();
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [replaceValidatedItems]);

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const cartLabel = isMounted
    ? `Abrir carrito con ${itemCount} ${itemCount === 1 ? "artículo" : "artículos"}`
    : "Abrir carrito";

  return (
    <>
      {syncNotice && (
        <div className="ow-cart-sync" role="status">
          <span>{syncNotice}</span>
          <button
            type="button"
            onClick={() => setSyncNotice("")}
            aria-label="Cerrar aviso del carrito"
          >
            <X size={14} />
          </button>
        </div>
      )}
      <button
        className="ow-header-shop-link ow-cart-trigger"
        type="button"
        onClick={openCart}
        aria-label={cartLabel}
      >
        <span>Carrito</span>
        <ShoppingBag size={17} aria-hidden="true" />
        {isMounted && itemCount > 0 && <span className="ow-cart-count">{itemCount}</span>}
      </button>

      {isOpen && (
        <div
          className="ow-cart-overlay"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeCart();
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") closeCart();
          }}
        >
          <section
            className="ow-cart-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ow-cart-title"
          >
            <div className="ow-cart-heading">
              <div>
                <span className="ow-eyebrow ow-eyebrow-dark">ONLY WEAR · A MEDIDA</span>
                <h2 id="ow-cart-title">Tu carrito</h2>
              </div>
              <button
                className="ow-cart-close"
                type="button"
                onClick={closeCart}
                aria-label="Cerrar carrito"
              >
                <X size={19} />
              </button>
            </div>

            {items.length === 0 ? (
              <div className="ow-cart-empty">
                <ShoppingBag size={30} strokeWidth={1.3} />
                <h3>Tu próximo diseño empieza acá.</h3>
                <p>Elegí una prenda del catálogo o personalizá una remera.</p>
                <button type="button" onClick={closeCart}>
                  Seguir explorando <ArrowRight size={15} />
                </button>
              </div>
            ) : (
              <>
                <div className="ow-cart-items">
                  {items.map((item) => (
                    <article className="ow-cart-item" key={item.id}>
                      {item.image ? (
                        <img src={item.image} alt={`Vista previa de ${item.title}`} />
                      ) : (
                        <div className="ow-cart-item-placeholder" aria-hidden="true">
                          OW
                        </div>
                      )}
                      <div className="ow-cart-item-copy">
                        <span className="ow-cart-item-tag">
                          {item.kind === "PERSONALIZADO" ? "DISEÑO PERSONALIZADO" : "PRENDA"}
                        </span>
                        <h3>{item.title}</h3>
                        <p>
                          {item.detail ?? "Remera"} · Talle {item.size}
                        </p>
                        <div className="ow-cart-quantity">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, -1)}
                            aria-label={`Quitar una unidad de ${item.title}`}
                          >
                            <Minus size={13} />
                          </button>
                          <span>{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, 1)}
                            aria-label={`Agregar una unidad de ${item.title}`}
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                        <strong>{currency.format(item.price * item.quantity)}</strong>
                      </div>
                      <button
                        className="ow-cart-remove"
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Quitar ${item.title} del carrito`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </article>
                  ))}
                </div>

                <div className="ow-cart-summary">
                  <div>
                    <span>Subtotal estimado</span>
                    <strong>{currency.format(total)}</strong>
                  </div>
                  <p>
                    El precio final y el stock se validan en el servidor al confirmar el
                    pedido.
                  </p>
                  <Link
                    href="/checkout"
                    className="ow-cart-continue"
                    onClick={closeCart}
                  >
                    Finalizar compra <ArrowRight size={16} />
                  </Link>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}

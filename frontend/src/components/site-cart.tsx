"use client";

import { useCartStore } from "@/store/cart-store";
import { ArrowRight, ShoppingBag, Trash2, X } from "lucide-react";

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
  const total = items.reduce((sum, item) => sum + item.price, 0);

  return (
    <>
      <button
        className="ow-header-shop-link ow-cart-trigger"
        type="button"
        onClick={openCart}
        aria-label={`Abrir carrito con ${items.length} ${items.length === 1 ? "diseño" : "diseños"}`}
      >
        <span>Carrito</span>
        <ShoppingBag size={17} aria-hidden="true" />
        {items.length > 0 && <span className="ow-cart-count">{items.length}</span>}
      </button>

      {isOpen && (
        <div
          className="ow-cart-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeCart();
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
                <p>Personalizá una remera y la vas a encontrar en este espacio.</p>
                <button type="button" onClick={closeCart}>
                  Seguir explorando <ArrowRight size={15} />
                </button>
              </div>
            ) : (
              <>
                <div className="ow-cart-items">
                  {items.map((item) => (
                    <article className="ow-cart-item" key={item.id}>
                      <img src={item.image} alt={`Vista previa de ${item.title}`} />
                      <div className="ow-cart-item-copy">
                        <span className="ow-cart-item-tag">DISEÑO PERSONALIZADO</span>
                        <h3>{item.title}</h3>
                        <p>{item.detail} · Talle {item.size}</p>
                        <strong>{currency.format(item.price)}</strong>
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
                    Tu diseño queda en el carrito para seguir revisándolo. Esta demo no procesa pagos ni crea pedidos.
                  </p>
                  <button className="ow-cart-continue" type="button" onClick={closeCart}>
                    Seguir diseñando <ArrowRight size={16} />
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { useCartStore } from '../store/useCartStore';

export default function CartDrawer() {
  const [mounted, setMounted] = useState(false);
  const {
    isOpen,
    closeCart,
    items,
    removeItem,
    updateQuantity,
    clearCart,
    totalPrice,
  } = useCartStore();

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  const total = totalPrice();

  const handleCheckout = () => {
    // Listo para que Santiago o el equipo conecten con POST /checkout y Mercado Pago
    alert(
      `¡Listo para Checkout!\nTotal a pagar: $${total.toLocaleString('es-AR')}\n\nAquí se conectará el endpoint POST /checkout y la preferencia de Mercado Pago.`
    );
  };

  return (
    <div
      className={`cart-drawer-overlay ${isOpen ? 'open' : ''}`}
      onClick={closeCart}
      aria-hidden={!isOpen}
    >
      <div
        className="cart-drawer"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Carrito de compras"
      >
        {/* Header del Carrito */}
        <div className="drawer-header">
          <div className="drawer-title-group">
            <h3>Tu Carrito</h3>
            <span className="drawer-badge">{items.length} artículos</span>
          </div>
          <button
            onClick={closeCart}
            className="drawer-close-btn"
            aria-label="Cerrar carrito"
          >
            ✕
          </button>
        </div>

        {/* Contenido / Lista de productos */}
        <div className="drawer-body">
          {items.length === 0 ? (
            <div className="empty-cart-state">
              <div className="empty-cart-icon">🛍️</div>
              <h4>Tu carrito está vacío</h4>
              <p>Personaliza tu primera remera y agrégala para verla reflejada aquí.</p>
              <button onClick={closeCart} className="btn-continue">
                Comenzar a Diseñar
              </button>
            </div>
          ) : (
            <div className="cart-items-list">
              {items.map((item) => (
                <div key={item.id} className="cart-item-card">
                  {/* Vista previa de la remera o producto */}
                  <div className="cart-item-image-wrapper">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.title}
                        className="cart-item-image"
                      />
                    ) : (
                      <div className="cart-item-placeholder">👕</div>
                    )}
                  </div>

                  {/* Detalles del producto */}
                  <div className="cart-item-info">
                    <div className="cart-item-header">
                      <h4 className="cart-item-title">{item.title}</h4>
                      <button
                        onClick={() => removeItem(item.id)}
                        className="btn-remove-item"
                        title="Eliminar producto"
                      >
                        🗑️
                      </button>
                    </div>

                    <div className="cart-item-meta">
                      <span className="item-meta-tag">Talle: {item.size}</span>
                      {item.isCustom && (
                        <span className="item-meta-custom">Estampa propia</span>
                      )}
                    </div>

                    <div className="cart-item-footer">
                      {/* Controles de cantidad */}
                      <div className="quantity-controls">
                        <button
                          onClick={() => updateQuantity(item.id, -1)}
                          className="qty-btn"
                          aria-label="Restar uno"
                        >
                          -
                        </button>
                        <span className="qty-number">{item.quantity}</span>
                        <button
                          onClick={() => updateQuantity(item.id, 1)}
                          className="qty-btn"
                          aria-label="Sumar uno"
                        >
                          +
                        </button>
                      </div>

                      {/* Precio */}
                      <div className="cart-item-price">
                        ${(item.price * item.quantity).toLocaleString('es-AR')}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer del Carrito con Subtotales y Botón de Pago */}
        {items.length > 0 && (
          <div className="drawer-footer">
            <div className="summary-row">
              <span className="summary-label">Subtotal</span>
              <span className="summary-value">${total.toLocaleString('es-AR')}</span>
            </div>
            <div className="summary-row">
              <span className="summary-label">Envío</span>
              <span className="summary-value text-green">Calculado al pagar</span>
            </div>

            <div className="total-divider" />

            <div className="summary-row total-row">
              <span className="total-label">Total estimado</span>
              <span className="total-amount">${total.toLocaleString('es-AR')}</span>
            </div>

            <button onClick={handleCheckout} className="btn-checkout">
              <span>Continuar al Pago</span>
              <span>🔒</span>
            </button>

            <button onClick={clearCart} className="btn-clear-cart">
              Vaciar carrito
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

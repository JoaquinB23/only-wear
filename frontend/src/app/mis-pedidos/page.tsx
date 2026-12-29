"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  Clock3,
  CreditCard,
  LoaderCircle,
  MapPin,
  MessageCircle,
  PackageCheck,
  ShoppingBag,
  Truck,
  X,
} from "lucide-react";
import { formatARS } from "@/components/admin-shell";
import { useAuth } from "@/hooks/useAuth";
import { whatsappNegocio } from "@/lib/whatsapp";
import { errorMessage } from "@/lib/api-errors";
import { apiService, getPublicImageUrl } from "@/services/api";
import type { EstadoPedido, Pedido } from "@/types";

const statusLabels: Record<EstadoPedido, string> = {
  PENDIENTE: "Pendiente",
  PAGADO: "Pagado",
  EN_PRODUCCION: "En producción",
  ENVIADO: "Enviado",
  ENTREGADO: "Entregado",
  CANCELADO: "Cancelado",
};

const statusIcons: Record<EstadoPedido, typeof Clock3> = {
  PENDIENTE: Clock3,
  PAGADO: Check,
  EN_PRODUCCION: PackageCheck,
  ENVIADO: Truck,
  ENTREGADO: Check,
  CANCELADO: X,
};

function fecha(iso: string): string {
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(iso));
}

export default function MisPedidosPage() {
  const router = useRouter();
  const { user, isLoading: isAuthLoading } = useAuth();
  const [orders, setOrders] = useState<Pedido[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [cancellingId, setCancellingId] = useState("");
  const [payingId, setPayingId] = useState("");

  const loadOrders = useCallback(async () => {
    setIsLoading(true);
    setLoadError("");
    try {
      setOrders(await apiService.getMisPedidos());
    } catch (error) {
      setLoadError(`No pudimos cargar tus pedidos. ${errorMessage(error)}`);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthLoading) return;
    if (!user) {
      router.replace("/login?next=/mis-pedidos");
      return;
    }
    void loadOrders();
  }, [isAuthLoading, loadOrders, router, user]);

  // Reutiliza el pedido PENDIENTE para generar una nueva preferencia de MP.
  // Si el backend no puede iniciar el pago, cancela el pedido y libera stock.
  async function pagarPedido(order: Pedido): Promise<void> {
    setPayingId(order.id);
    setActionError("");
    try {
      const preference = await apiService.createPreference(order.id);
      const checkoutUrl = preference.initPoint ?? preference.sandboxInitPoint;
      if (!checkoutUrl) {
        throw new Error("Mercado Pago no devolvió un link de pago.");
      }
      window.location.assign(checkoutUrl);
    } catch (error) {
      setActionError(`No se pudo iniciar el pago. ${errorMessage(error)}`);
      // El pedido pudo quedar cancelado por la limpieza de huérfanos.
      void loadOrders();
    } finally {
      setPayingId("");
    }
  }

  async function cancelarPedido(order: Pedido): Promise<void> {
    const confirmado = window.confirm(
      `¿Cancelar el pedido #${order.id.slice(0, 8)}? El stock de las prendas vuelve al catálogo.`,
    );
    if (!confirmado) return;

    setCancellingId(order.id);
    setActionError("");
    try {
      const updated = await apiService.cancelarPedido(order.id);
      setOrders((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } catch (error) {
      setActionError(`No se pudo cancelar el pedido. ${errorMessage(error)}`);
    } finally {
      setCancellingId("");
    }
  }

  if (isAuthLoading || !user) {
    return (
      <div className="ow-store ow-auth-page">
        <section className="ow-auth-card">
          <span className="ow-eyebrow ow-eyebrow-dark">
            <LoaderCircle className="ow-spin" size={14} /> VERIFICANDO SESIÓN
          </span>
          <h1>Un momento.</h1>
          <p>Necesitás iniciar sesión para ver tus pedidos.</p>
        </section>
      </div>
    );
  }

  return (
    <div className="ow-store ow-mis-pedidos">
      <div className="ow-mis-pedidos-heading">
        <div>
          <span className="ow-eyebrow ow-eyebrow-dark">TU HISTORIAL</span>
          <h1>Mis pedidos</h1>
          <p>Acá ves cada compra que confirmaste, del más reciente al más viejo.</p>
        </div>
        <Link href="/catalogo" className="ow-outline-button">
          Seguir comprando <ArrowRight size={16} />
        </Link>
      </div>

      {loadError && (
        <div className="ow-notice ow-error-notice" role="alert">
          {loadError}
          <button type="button" onClick={() => void loadOrders()}>
            Reintentar
          </button>
        </div>
      )}
      {actionError && (
        <div className="ow-notice ow-error-notice" role="alert">
          {actionError}
          <button type="button" onClick={() => setActionError("")} aria-label="Cerrar aviso">
            <X size={16} />
          </button>
        </div>
      )}

      <div className="ow-orders-list">
        {isLoading ? (
          <div className="ow-products-loading">
            <LoaderCircle className="ow-spin" size={20} /> Cargando tus pedidos...
          </div>
        ) : orders.length === 0 ? (
          <div className="ow-empty-state">
            <ShoppingBag size={22} />
            <h3>Todavía no hiciste pedidos.</h3>
            <p>Cuando confirmes una compra va a aparecer acá con su estado.</p>
            <Link href="/catalogo" className="ow-primary-button">
              Ver el catálogo <ArrowRight size={16} />
            </Link>
          </div>
        ) : (
          orders.map((order) => {
            const StatusIcon = statusIcons[order.estado];
            const pagoPendiente =
              order.estado === "PENDIENTE" && order.metodoPago === "MERCADO_PAGO";

            return (
              <article className="ow-order-card" key={order.id}>
                <div className="ow-order-card-top">
                  <div>
                    <span className="ow-order-number">#{order.id.slice(0, 8)}</span>
                    <span className={`ow-order-status status-${order.estado.toLowerCase()}`}>
                      <StatusIcon size={14} />
                      {statusLabels[order.estado]}
                    </span>
                  </div>
                  <span className="ow-order-date">{fecha(order.createdAt)}</span>
                </div>
                <div className="ow-order-card-body">
                  <div className="ow-order-items">
                    <span className="ow-table-label">ARTÍCULOS</span>
                    {order.items.map((item) => (
                      <div className="ow-order-item" key={item.id}>
                        <p>
                          {item.cantidad}<span>×</span>
                          {item.tipo === "PERSONALIZADO"
                            ? "Remera personalizada"
                            : item.talleProducto?.producto?.nombre ?? "Prenda de catálogo"}
                        </p>
                        {item.tipo === "CATALOGO" && item.talleProducto && (
                          <small className="ow-order-item-meta">
                            Talle {item.talleProducto.talle} · {formatARS(Number(item.precioUnitario))} c/u
                          </small>
                        )}
                        {item.tipo === "PERSONALIZADO" && item.disenioPersonalizado && (
                          <div className="ow-order-design">
                            <img
                              src={getPublicImageUrl(item.disenioPersonalizado.imagenUrl)}
                              alt="Tu diseño personalizado"
                            />
                            <div>
                              <small className="ow-order-item-meta">
                                Talle {item.disenioPersonalizado.talle} · {item.disenioPersonalizado.color ? `Color ${item.disenioPersonalizado.color}` : "Color sin registrar"} · {formatARS(Number(item.precioUnitario))} c/u
                              </small>
                              <small className="ow-order-item-meta">
                                X {Math.round(item.disenioPersonalizado.posicionX)}% · Y{" "}
                                {Math.round(item.disenioPersonalizado.posicionY)}% · Escala{" "}
                                {Math.round(item.disenioPersonalizado.escala * 100)}%
                              </small>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="ow-order-total">
                    <span className="ow-table-label">IMPORTE TOTAL</span>
                    <strong>{formatARS(Number(order.total))}</strong>
                    <small>
                      {order.metodoPago === "MERCADO_PAGO" ? "Mercado Pago" : "Efectivo"}
                      {" · "}
                      {order.tipoEntrega === "ENVIO_EN_EL_DIA" ? "Envío en el día" : "Encuentro local"}
                    </small>
                  </div>
                  <div className="ow-order-action">
                    <div className="ow-order-actions">
                      {order.estado === "CANCELADO" ? (
                        <span className="ow-cancelled-label">
                          <X size={15} /> Pedido cancelado
                        </span>
                      ) : order.estado === "ENTREGADO" ? (
                        <span className="ow-delivered-label">
                          <Check size={15} /> Pedido entregado
                        </span>
                      ) : order.estado === "PENDIENTE" ? (
                        <>
                          {pagoPendiente ? (
                            <span className="ow-payment-pending">
                              <Clock3 size={15} /> Pago pendiente
                            </span>
                          ) : (
                            <span className="ow-order-date">
                              Actualizado: {fecha(order.updatedAt)}
                            </span>
                          )}
                          {pagoPendiente && (
                            <button
                              type="button"
                              className="ow-pay-button"
                              disabled={payingId === order.id || cancellingId === order.id}
                              onClick={() => void pagarPedido(order)}
                            >
                              {payingId === order.id ? (
                                <LoaderCircle className="ow-spin" size={15} />
                              ) : (
                                <CreditCard size={15} />
                              )}
                              {order.mpPreferenceId ? "Reintentar pago" : "Pagar ahora"}
                            </button>
                          )}
                          <button
                            type="button"
                            className="ow-cancel-button"
                            disabled={cancellingId === order.id}
                            onClick={() => void cancelarPedido(order)}
                          >
                            {cancellingId === order.id ? (
                              <LoaderCircle className="ow-spin" size={15} />
                            ) : (
                              <X size={15} />
                            )}
                            Cancelar pedido
                          </button>
                        </>
                      ) : (
                        <span className="ow-order-date">
                          Actualizado: {fecha(order.updatedAt)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                {order.direccionEntrega && (
                  <p className="ow-order-address">
                    <MapPin size={13} /> Entrega: {order.direccionEntrega}
                  </p>
                )}
                <p className="ow-order-address">
                  <MessageCircle size={13} />
                  <a href={whatsappNegocio(`Hola, tengo una consulta sobre mi pedido #${order.id.slice(0, 8)}.`)} target="_blank" rel="noreferrer">
                    Consultar por WhatsApp
                  </a>
                  {order.estado !== "PENDIENTE" && order.estado !== "CANCELADO" && (
                    <Link href={`/arrepentimiento?pedido=${order.id.slice(0, 8)}`}>Arrepentirme de esta compra</Link>
                  )}
                </p>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  Clock3,
  LoaderCircle,
  MapPin,
  PackageCheck,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { formatARS } from "@/components/admin-shell";
import { useAuth } from "@/hooks/useAuth";
import { errorMessage } from "@/lib/api-errors";
import { apiService } from "@/services/api";
import type { EstadoPedido, Pedido } from "@/types";

const statusLabels: Record<EstadoPedido, string> = {
  PENDIENTE: "Pendiente",
  PAGADO: "Pagado",
  EN_PRODUCCION: "En producción",
  ENVIADO: "Enviado",
  ENTREGADO: "Entregado",
};

const statusIcons: Record<EstadoPedido, typeof Clock3> = {
  PENDIENTE: Clock3,
  PAGADO: Check,
  EN_PRODUCCION: PackageCheck,
  ENVIADO: Truck,
  ENTREGADO: Check,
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
                      <p key={item.id}>
                        {item.cantidad}<span>×</span>
                        {item.tipo === "PERSONALIZADO"
                          ? "Remera personalizada"
                          : "Prenda de catálogo"}
                      </p>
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
                    {pagoPendiente ? (
                      <span className="ow-payment-pending">
                        <Clock3 size={15} /> Pago pendiente
                      </span>
                    ) : order.estado === "ENTREGADO" ? (
                      <span className="ow-delivered-label">
                        <Check size={15} /> Pedido entregado
                      </span>
                    ) : (
                      <span className="ow-order-date">Actualizado: {fecha(order.updatedAt)}</span>
                    )}
                  </div>
                </div>
                {order.direccionEntrega && (
                  <p className="ow-order-address">
                    <MapPin size={13} /> Entrega: {order.direccionEntrega}
                  </p>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}

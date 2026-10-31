"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Check, Clock3, LoaderCircle, PackageCheck, Truck, X } from "lucide-react";
import { AdminShell, formatARS } from "@/components/admin-shell";
import { useAuth } from "@/hooks/useAuth";
import { errorMessage } from "@/lib/api-errors";
import { apiService } from "@/services/api";
import type { EstadoPedido, Pedido } from "@/types";

const statuses: Array<EstadoPedido | "TODOS"> = [
  "TODOS",
  "PENDIENTE",
  "PAGADO",
  "EN_PRODUCCION",
  "ENVIADO",
  "ENTREGADO",
];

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

const nextStatusMap: Record<EstadoPedido, EstadoPedido | null> = {
  PENDIENTE: "PAGADO",
  PAGADO: "EN_PRODUCCION",
  EN_PRODUCCION: "ENVIADO",
  ENVIADO: "ENTREGADO",
  ENTREGADO: null,
};

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Pedido[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [filter, setFilter] = useState<EstadoPedido | "TODOS">("TODOS");
  const [notice, setNotice] = useState("");
  const [updatingId, setUpdatingId] = useState("");
  const { user } = useAuth();
  const isAdmin = user?.rol === "ADMINISTRADOR";

  const loadOrders = useCallback(async () => {
    setIsLoading(true);
    setLoadError("");
    try {
      setOrders(await apiService.getPedidos());
    } catch (error) {
      setLoadError(`No pudimos cargar los pedidos. ${errorMessage(error)}`);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    void loadOrders();
  }, [isAdmin, loadOrders]);

  const filteredOrders = orders.filter((order) => filter === "TODOS" || order.estado === filter);

  async function advanceOrder(order: Pedido): Promise<void> {
    const nextStatus = nextStatusMap[order.estado];
    if (!nextStatus) return;

    setUpdatingId(order.id);
    setNotice("");
    try {
      const updated = await apiService.updatePedidoStatus(order.id, { estado: nextStatus });
      setOrders((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      setNotice(`El pedido ${order.id.slice(0, 8)} avanzó a ${statusLabels[nextStatus]}.`);
    } catch (error) {
      setNotice(`No se pudo actualizar el pedido. ${errorMessage(error)}`);
    } finally {
      setUpdatingId("");
    }
  }

  return (
    <AdminShell>
      <div className="ow-admin-page-heading">
        <div>
          <span className="ow-eyebrow ow-eyebrow-dark">DE LA TIENDA A SU PUERTA</span>
          <h1>Pedidos</h1>
          <p>Los pedidos se leen y actualizan en PostgreSQL a través de la API.</p>
        </div>
        <div className="ow-orders-total">{orders.length}<span>PEDIDOS</span></div>
      </div>

      {notice && (
        <div className="ow-notice" role="status">
          <Check size={17} />{notice}
          <button type="button" onClick={() => setNotice("")} aria-label="Cerrar aviso"><X size={16} /></button>
        </div>
      )}
      {loadError && (
        <div className="ow-notice ow-error-notice" role="alert">
          {loadError}
          <button type="button" onClick={() => void loadOrders()}>Reintentar</button>
        </div>
      )}

      <div className="ow-order-filters" role="group" aria-label="Filtrar pedidos por estado">
        {statuses.map((status) => (
          <button
            type="button"
            key={status}
            className={filter === status ? "is-selected" : ""}
            onClick={() => setFilter(status)}
          >
            {status === "TODOS" ? "Todos" : statusLabels[status]}
            {status === "TODOS" && <span>{orders.length}</span>}
          </button>
        ))}
      </div>

      <div className="ow-orders-list">
        {isLoading ? (
          <div className="ow-products-loading"><LoaderCircle className="ow-spin" size={20} /> Cargando pedidos de la base de datos...</div>
        ) : filteredOrders.length === 0 ? (
          <div className="ow-empty-state">
            <h3>No hay pedidos en este estado.</h3>
            <p>Cuando se confirme una compra desde el checkout va a aparecer acá.</p>
          </div>
        ) : (
          filteredOrders.map((order) => {
            const StatusIcon = statusIcons[order.estado];
            const nextStatus = nextStatusMap[order.estado];
            return (
              <article className="ow-order-card" key={order.id}>
                <div className="ow-order-card-top">
                  <div>
                    <span className="ow-order-number">#{order.id.slice(0, 8)}</span>
                    <span className={`ow-order-status status-${order.estado.toLowerCase()}`}>
                      <StatusIcon size={14} />{statusLabels[order.estado]}
                    </span>
                  </div>
                  <span className="ow-order-date">
                    {new Intl.DateTimeFormat("es-AR", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    }).format(new Date(order.createdAt))}
                  </span>
                </div>
                <div className="ow-order-card-body">
                  <div className="ow-order-items">
                    <span className="ow-table-label">ARTÍCULOS</span>
                    {order.items.map((item) => (
                      <p key={item.id}>
                        {item.cantidad}<span>×</span>
                        {item.tipo === "PERSONALIZADO" ? "Remera personalizada" : "Prenda de catálogo"}
                      </p>
                    ))}
                  </div>
                  <div className="ow-order-total">
                    <span className="ow-table-label">IMPORTE TOTAL</span>
                    <strong>{formatARS(Number(order.total))}</strong>
                    <small>{order.metodoPago === "MERCADO_PAGO" ? "Mercado Pago" : "Efectivo"}</small>
                  </div>
                  <div className="ow-order-action">
                    {nextStatus ? (
                      <button
                        type="button"
                        disabled={updatingId === order.id}
                        onClick={() => void advanceOrder(order)}
                      >
                        {updatingId === order.id ? <LoaderCircle className="ow-spin" size={15} /> : null}
                        Pasar a {statusLabels[nextStatus]} <ArrowRight size={15} />
                      </button>
                    ) : (
                      <span className="ow-delivered-label"><Check size={15} /> Pedido entregado</span>
                    )}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
      <p className="ow-admin-disclaimer">
        Las transiciones siguen el flujo Pendiente → Pagado → En producción → Enviado → Entregado.
      </p>
    </AdminShell>
  );
}

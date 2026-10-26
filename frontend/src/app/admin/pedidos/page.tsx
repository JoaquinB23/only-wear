"use client";

import { useState, useSyncExternalStore } from "react";
import { ArrowRight, Check, Clock3, PackageCheck, Truck } from "lucide-react";
import { AdminShell, formatARS } from "@/components/admin-shell";
import {
  advanceDemoOrder,
  getDemoSnapshot,
  nextOrderStatus,
  subscribeDemoStore,
  type OrderStatus,
} from "@/lib/demo-store";

const statuses: Array<OrderStatus | "TODOS"> = [
  "TODOS",
  "PENDIENTE",
  "PAGADO",
  "EN_PRODUCCION",
  "ENVIADO",
  "ENTREGADO",
];

const statusLabels: Record<OrderStatus, string> = {
  PENDIENTE: "Pendiente",
  PAGADO: "Pagado",
  EN_PRODUCCION: "En producción",
  ENVIADO: "Enviado",
  ENTREGADO: "Entregado",
};

const statusIcons: Record<OrderStatus, typeof Clock3> = {
  PENDIENTE: Clock3,
  PAGADO: Check,
  EN_PRODUCCION: PackageCheck,
  ENVIADO: Truck,
  ENTREGADO: Check,
};

export default function AdminOrdersPage() {
  const { orders } = useSyncExternalStore(
    subscribeDemoStore,
    getDemoSnapshot,
    getDemoSnapshot,
  );
  const [filter, setFilter] = useState<OrderStatus | "TODOS">("TODOS");
  const [notice, setNotice] = useState("");
  const filteredOrders = orders.filter((order) => filter === "TODOS" || order.status === filter);

  return (
    <AdminShell>
      <div className="ow-admin-page-heading">
        <div><span className="ow-eyebrow ow-eyebrow-dark">DE LA TIENDA A SU PUERTA</span><h1>Pedidos</h1><p>Cada pedido cuenta. Seguí su recorrido paso a paso.</p></div>
        <div className="ow-orders-total">{orders.length}<span>PEDIDOS DE EJEMPLO</span></div>
      </div>
      <div className="ow-demo-banner"><span className="ow-demo-banner-dot" /><span>Datos de demostración · Cambiar un estado solo actualiza esta sesión. No se realizan pagos.</span></div>
      {notice && <div className="ow-notice" role="status"><Check size={17} />{notice}<button type="button" onClick={() => setNotice("")} aria-label="Cerrar aviso"><span>×</span></button></div>}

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
        {filteredOrders.length === 0 ? (
          <div className="ow-empty-state"><h3>No hay pedidos en este estado.</h3><p>Elegí otro estado para ver más pedidos.</p></div>
        ) : filteredOrders.map((order) => {
          const NextIcon = statusIcons[order.status];
          const nextStatus = nextOrderStatus(order.status);
          return (
            <article className="ow-order-card" key={order.id}>
              <div className="ow-order-card-top">
                <div><span className="ow-order-number">#{order.id}</span><span className={`ow-order-status status-${order.status.toLowerCase()}`}><NextIcon size={14} />{statusLabels[order.status]}</span></div>
                <span className="ow-order-date">{new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long", year: "numeric" }).format(new Date(order.date))}</span>
              </div>
              <div className="ow-order-card-body">
                <div className="ow-order-items"><span className="ow-table-label">ARTÍCULOS</span>{order.items.map((item) => <p key={item.name}>{item.quantity}<span>×</span>{item.name}</p>)}</div>
                <div className="ow-order-total"><span className="ow-table-label">IMPORTE TOTAL</span><strong>{formatARS(order.total)}</strong><small>Importe de demostración</small></div>
                <div className="ow-order-action">
                  {nextStatus ? (
                    <button type="button" onClick={() => {
                      if (advanceDemoOrder(order.id)) {
                        setNotice(`El pedido ${order.id} avanzó a ${statusLabels[nextStatus]}.`);
                      }
                    }}>
                      Pasar a {statusLabels[nextStatus]} <ArrowRight size={15} />
                    </button>
                  ) : <span className="ow-delivered-label"><Check size={15} /> Pedido entregado</span>}
                </div>
              </div>
            </article>
          );
        })}
      </div>
      <p className="ow-admin-disclaimer">Las transiciones siguen el flujo Pendiente → Pagado → En producción → Enviado → Entregado. No se procesan pagos.</p>
    </AdminShell>
  );
}

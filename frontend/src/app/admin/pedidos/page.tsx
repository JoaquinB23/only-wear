"use client";

import { artworkStyle, shirtImage, shirtTones } from "@/lib/shirt-preview";

import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Check, Clock3, LoaderCircle, Mail, MapPin, PackageCheck, Truck, X } from "lucide-react";
import { AdminArrepentimientos } from "@/components/admin-arrepentimientos";
import { AdminShell, formatARS } from "@/components/admin-shell";
import { useAuth } from "@/hooks/useAuth";
import { whatsappCliente } from "@/lib/whatsapp";
import { errorMessage } from "@/lib/api-errors";
import { apiService, getPublicImageUrl } from "@/services/api";
import type { DisenioPersonalizado, EstadoPedido, Pedido, PedidoAdmin } from "@/types";

function VistaPrevia({ design }: { design: DisenioPersonalizado }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return <p role="status">No se pudo cargar la estampa de este pedido.</p>;
  }
  return (
    <div className="ow-customizer-stage ow-order-preview" role="img" aria-label="Vista previa de la remera con la estampa del cliente">
      <img className="ow-customizer-shirt" alt="" src={shirtImage(shirtTones.find(tone => tone.label === design.color)?.id ?? "chalk")} />
      <div className="ow-print-artwork" style={artworkStyle(design.posicionX, design.posicionY, design.escala)}>
        <img src={getPublicImageUrl(design.imagenUrl)} alt="" onError={() => setFailed(true)} />
      </div>
    </div>
  );
}

const statuses: Array<EstadoPedido | "TODOS"> = [
  "TODOS",
  "PENDIENTE",
  "PAGADO",
  "EN_PRODUCCION",
  "ENVIADO",
  "ENTREGADO",
  "CANCELADO",
];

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

const nextStatusMap: Record<EstadoPedido, EstadoPedido | null> = {
  PENDIENTE: "PAGADO",
  PAGADO: "EN_PRODUCCION",
  EN_PRODUCCION: "ENVIADO",
  ENVIADO: "ENTREGADO",
  ENTREGADO: null,
  CANCELADO: null,
};

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<PedidoAdmin[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [filter, setFilter] = useState<EstadoPedido | "TODOS">("TODOS");
  const [notice, setNotice] = useState<{ text: string; kind: "ok" | "error" } | null>(null);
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
    setNotice(null);
    try {
      const updated = await apiService.updatePedidoStatus(order.id, { estado: nextStatus });
      setOrders((current) => current.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)));
      const avanzo = `El pedido ${order.id.slice(0, 8)} avanzó a ${statusLabels[nextStatus]}`;
      setNotice(updated.ultimoMailEstado === updated.estado
        ? { kind: "ok", text: `${avanzo} y le avisamos al cliente por mail.` }
        : { kind: "error", text: `${avanzo}, pero el mail no salió. Podés enviarlo desde el pedido.` });
    } catch (error) {
      // Incluye el 409 del backend con la transición permitida.
      setNotice({
        kind: "error",
        text: `No se pudo actualizar el pedido. ${errorMessage(error)}`,
      });
    } finally {
      setUpdatingId("");
    }
  }

  async function sendMail(order: Pedido): Promise<void> {
    setUpdatingId(order.id);
    setNotice(null);
    try {
      const updated = await apiService.reenviarMailPedido(order.id);
      setOrders((current) => current.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)));
      setNotice({ kind: "ok", text: `Enviamos el mail del pedido ${order.id.slice(0, 8)}.` });
    } catch (error) {
      setNotice({ kind: "error", text: errorMessage(error) });
    } finally {
      setUpdatingId("");
    }
  }

  async function resolveReview(order: Pedido): Promise<void> {
    if (!window.confirm("¿Ya revisaste este pago en Mercado Pago y devolviste el dinero si correspondía?")) return;

    setUpdatingId(order.id);
    setNotice(null);
    try {
      const updated = await apiService.resolverRevisionPago(order.id);
      setOrders((current) => current.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)));
      setNotice({ kind: "ok", text: `El pago del pedido ${order.id.slice(0, 8)} quedó como revisado.` });
    } catch (error) {
      setNotice({ kind: "error", text: `No se pudo marcar el pago como revisado. ${errorMessage(error)}` });
    } finally {
      setUpdatingId("");
    }
  }

  async function cancelOrder(order: Pedido): Promise<void> {
    const confirmado = window.confirm(
      `¿Cancelar el pedido #${order.id.slice(0, 8)}? El stock de las prendas vuelve al catálogo.`,
    );
    if (!confirmado) return;

    setUpdatingId(order.id);
    setNotice(null);
    try {
      const updated = await apiService.cancelarPedido(order.id);
      setOrders((current) => current.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)));
      setNotice({
        kind: "ok",
        text: `El pedido ${order.id.slice(0, 8)} quedó cancelado y el stock volvió al catálogo.`,
      });
    } catch (error) {
      setNotice({
        kind: "error",
        text: `No se pudo cancelar el pedido. ${errorMessage(error)}`,
      });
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
          <p>Revisá cada compra, coordiná la entrega y actualizá su estado.</p>
        </div>
        <div className="ow-orders-total">{orders.length}<span>PEDIDOS</span></div>
      </div>

      {notice && (
        <div
          className={notice.kind === "error" ? "ow-notice ow-error-notice" : "ow-notice"}
          role={notice.kind === "error" ? "alert" : "status"}
        >
          {notice.kind === "error" ? <X size={17} /> : <Check size={17} />}
          {notice.text}
          <button type="button" onClick={() => setNotice(null)} aria-label="Cerrar aviso"><X size={16} /></button>
        </div>
      )}
      {loadError && (
        <div className="ow-notice ow-error-notice" role="alert">
          {loadError}
          <button type="button" onClick={() => void loadOrders()}>Reintentar</button>
        </div>
      )}

      <AdminArrepentimientos />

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
          <div className="ow-products-loading"><LoaderCircle className="ow-spin" size={20} /> Cargando pedidos...</div>
        ) : filteredOrders.length === 0 ? (
          <div className="ow-empty-state">
            <h3>No hay pedidos en este estado.</h3>
            <p>Cuando se confirme una compra desde el checkout va a aparecer acá.</p>
          </div>
        ) : (
          filteredOrders.map((order) => {
            const StatusIcon = statusIcons[order.estado];
            const nextStatus = nextStatusMap[order.estado];
            const whatsapp = order.telefonoContacto && whatsappCliente(
              order.telefonoContacto,
              `Hola, te escribimos de Only Wear por tu pedido #${order.id.slice(0, 8)}.`,
            );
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
                {order.revisionPago && !order.revisionResueltaAt && (
                  <div className="ow-notice ow-error-notice" role="alert">
                    <span><strong>Pago a revisar:</strong> {order.revisionPago}</span>
                    <button type="button" disabled={updatingId === order.id} onClick={() => void resolveReview(order)}>
                      Marcar como revisado
                    </button>
                  </div>
                )}
                {order.revisionPago && order.revisionResueltaAt && (
                  <p className="ow-order-address">Pago ya revisado: {order.revisionPago}</p>
                )}
                <div className="ow-order-card-body">
                  <div className="ow-order-items">
                    <p>
                      <a href={`mailto:${encodeURIComponent(order.usuario.email).replace("%40", "@")}`}>
                        Escribir al cliente ({order.usuario.email})
                      </a>
                    </p>
                    {order.telefonoContacto && (
                      <p>Teléfono de contacto: <a href={`tel:${order.telefonoContacto}`}>{order.telefonoContacto}</a></p>
                    )}
                    {whatsapp && (
                      <p><a href={whatsapp} target="_blank" rel="noreferrer">Escribir al cliente por WhatsApp</a></p>
                    )}
                    <p>
                      <MapPin size={13} />{" "}
                      {order.tipoEntrega === "ENVIO_EN_EL_DIA" ? "Envío en el día" : "Encuentro local"}
                      {order.direccionEntrega && `: ${order.direccionEntrega}`}
                    </p>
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
                            <VistaPrevia key={item.disenioPersonalizado.imagenUrl} design={item.disenioPersonalizado} />
                            <div>
                              <small className="ow-order-item-meta">
                                Talle {item.disenioPersonalizado.talle} · {item.disenioPersonalizado.color ? `Color ${item.disenioPersonalizado.color}` : "Color sin registrar"} · {formatARS(Number(item.precioUnitario))} c/u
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
                    <small>{order.metodoPago === "MERCADO_PAGO" ? "Mercado Pago" : "Efectivo"}</small>
                  </div>
                  <div className="ow-order-action">
                    <div className="ow-order-actions">
                      {nextStatus ? (
                        <button
                          type="button"
                          disabled={updatingId === order.id}
                          onClick={() => void advanceOrder(order)}
                        >
                          {updatingId === order.id ? <LoaderCircle className="ow-spin" size={15} /> : null}
                          Pasar a {statusLabels[nextStatus]} <ArrowRight size={15} />
                        </button>
                      ) : order.estado === "CANCELADO" ? (
                        <span className="ow-cancelled-label"><X size={15} /> Pedido cancelado</span>
                      ) : (
                        <span className="ow-delivered-label"><Check size={15} /> Pedido entregado</span>
                      )}
                      {order.estado !== "CANCELADO" && (
                        <button
                          type="button"
                          title={order.ultimoMailEstado === order.estado ? "El cliente ya recibió el aviso de este estado" : "Todavía no salió el aviso de este estado"}
                          disabled={updatingId === order.id}
                          onClick={() => void sendMail(order)}
                        >
                          <Mail size={15} /> {order.ultimoMailEstado === order.estado ? "Reenviar mail" : "Enviar mail"}
                        </button>
                      )}
                      {order.estado === "PENDIENTE" && (
                        <button
                          type="button"
                          className="ow-cancel-button"
                          disabled={updatingId === order.id}
                          onClick={() => void cancelOrder(order)}
                        >
                          <X size={15} /> Cancelar
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
      <p className="ow-admin-disclaimer">
        Las transiciones siguen el flujo Pendiente → Pagado → En producción → Enviado → Entregado.
        Un pedido pendiente también se puede cancelar: el stock vuelve al catálogo.
        Los pedidos de Mercado Pago sin pagar se cancelan solos 24 horas después de vencer el link de pago.
      </p>
    </AdminShell>
  );
}

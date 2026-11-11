"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Boxes,
  CircleDollarSign,
  LoaderCircle,
  Package,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import { AdminShell, formatARS } from "@/components/admin-shell";
import { useAuth } from "@/hooks/useAuth";
import { errorMessage } from "@/lib/api-errors";
import { apiService } from "@/services/api";
import type { EstadoPedido, Pedido, Producto } from "@/types";

const statusLabels: Record<EstadoPedido, string> = {
  PENDIENTE: "Pendiente",
  PAGADO: "Pagado",
  EN_PRODUCCION: "En producción",
  ENVIADO: "Enviado",
  ENTREGADO: "Entregado",
  CANCELADO: "Cancelado",
};

export default function AdminDashboardPage() {
  const [products, setProducts] = useState<Producto[]>([]);
  const [orders, setOrders] = useState<Pedido[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const { user } = useAuth();
  const isAdmin = user?.rol === "ADMINISTRADOR";

  useEffect(() => {
    if (!isAdmin) return;
    let isCurrent = true;

    async function load(): Promise<void> {
      setIsLoading(true);
      setLoadError("");
      try {
        const [nextProducts, nextOrders] = await Promise.all([
          apiService.getProductosAdmin(),
          apiService.getPedidos(),
        ]);
        if (!isCurrent) return;
        setProducts(nextProducts);
        setOrders(nextOrders);
      } catch (error) {
        if (!isCurrent) return;
        setLoadError(errorMessage(error, "No se pudo cargar el resumen."));
      } finally {
        if (isCurrent) setIsLoading(false);
      }
    }

    void load();
    return () => {
      isCurrent = false;
    };
  }, [isAdmin]);

  const totalStock = products.reduce(
    (sum, product) => sum + product.talles.reduce((sizeSum, size) => sizeSum + size.stock, 0),
    0,
  );
  const sales = orders
    .filter((order) => order.estado !== "PENDIENTE")
    .reduce((sum, order) => sum + Number(order.total), 0);

  return (
    <AdminShell>
      <div className="ow-admin-page-heading">
        <div>
          <span className="ow-eyebrow ow-eyebrow-dark">RESUMEN DE LA TIENDA</span>
          <h1>Un buen día para crear.</h1>
          <p>Acá tenés un vistazo de lo que pasa en tu tienda.</p>
        </div>
        <Link href="/catalogo" className="ow-outline-button">Ver tienda <ArrowUpRight size={16} /></Link>
      </div>

      <div className="ow-live-banner">
        {isLoading ? <LoaderCircle className="ow-spin" size={16} /> : <Sparkles size={16} />}
        <span>
          {loadError
            ? `No pudimos cargar los datos: ${loadError}`
            : "Datos leídos en vivo desde PostgreSQL a través de la API."}
        </span>
      </div>

      <section className="ow-metrics-grid" aria-label="Métricas de tienda">
        <article className="ow-metric-card">
          <div className="ow-metric-top"><span>PRODUCTOS</span><span className="ow-metric-icon"><Package size={18} /></span></div>
          <strong>{products.length}</strong><small>En el catálogo</small>
          <div className="ow-metric-foot"><span>{products.filter((product) => product.visible).length} visibles en tienda</span></div>
        </article>
        <article className="ow-metric-card">
          <div className="ow-metric-top"><span>PEDIDOS</span><span className="ow-metric-icon"><ShoppingBag size={18} /></span></div>
          <strong>{orders.length}</strong><small>En total</small>
          <div className="ow-metric-foot"><span>{orders.filter((order) => order.estado === "PENDIENTE").length} necesitan atención</span></div>
        </article>
        <article className="ow-metric-card ow-metric-highlight">
          <div className="ow-metric-top"><span>VENTAS REGISTRADAS</span><span className="ow-metric-icon"><CircleDollarSign size={18} /></span></div>
          <strong>{formatARS(sales)}</strong><small>Pedidos pagados o posteriores</small>
          <div className="ow-metric-foot"><span>Datos de PostgreSQL</span></div>
        </article>
        <article className="ow-metric-card">
          <div className="ow-metric-top"><span>UNIDADES EN STOCK</span><span className="ow-metric-icon"><Boxes size={18} /></span></div>
          <strong>{totalStock}</strong><small>En todas las variantes</small>
          <div className="ow-metric-foot"><span>Actualizado desde la base</span></div>
        </article>
      </section>

      <section className="ow-admin-lower-grid">
        <div className="ow-admin-panel">
          <div className="ow-panel-heading"><div><span className="ow-panel-kicker">TU TIENDA</span><h2>Accesos rápidos</h2></div></div>
          <Link href="/admin/productos" className="ow-quick-link"><span className="ow-quick-icon"><Package size={19} /></span><span><strong>Gestionar productos</strong><small>Actualizá precios, stock y visibilidad</small></span><ArrowRight size={17} /></Link>
          <Link href="/admin/pedidos" className="ow-quick-link"><span className="ow-quick-icon ow-quick-icon-green"><ShoppingBag size={19} /></span><span><strong>Revisar pedidos</strong><small>Seguí cada pedido hasta su entrega</small></span><ArrowRight size={17} /></Link>
          <Link href="/catalogo" className="ow-quick-link"><span className="ow-quick-icon ow-quick-icon-sand"><ArrowUpRight size={19} /></span><span><strong>Explorar el catálogo</strong><small>Así se ve la tienda para tus clientes</small></span><ArrowRight size={17} /></Link>
        </div>
        <div className="ow-admin-panel ow-recent-panel">
          <div className="ow-panel-heading"><div><span className="ow-panel-kicker">LO ÚLTIMO</span><h2>Pedidos recientes</h2></div><Link href="/admin/pedidos">Ver todos <ArrowRight size={14} /></Link></div>
          {orders.length === 0 ? (
            <p className="ow-admin-disclaimer">Todavía no hay pedidos registrados.</p>
          ) : (
            orders.slice(0, 3).map((order) => (
              <div className="ow-recent-order" key={order.id}>
                <span className="ow-order-dot" />
                <span><strong>#{order.id.slice(0, 8)}</strong><small>{order.items.reduce((count, item) => count + item.cantidad, 0)} artículos</small></span>
                <span className="ow-recent-order-end"><strong>{formatARS(Number(order.total))}</strong><small>{statusLabels[order.estado]}</small></span>
              </div>
            ))
          )}
        </div>
      </section>
      <p className="ow-admin-disclaimer">Panel conectado a la API y a PostgreSQL.</p>
    </AdminShell>
  );
}

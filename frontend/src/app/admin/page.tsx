"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight, Boxes, CircleDollarSign, Package, ShoppingBag, Sparkles } from "lucide-react";
import { useSyncExternalStore } from "react";
import { AdminShell, formatARS } from "@/components/admin-shell";
import { getDemoSnapshot, subscribeDemoStore } from "@/lib/demo-store";

export default function AdminDashboardPage() {
  const { products, orders } = useSyncExternalStore(
    subscribeDemoStore,
    getDemoSnapshot,
    getDemoSnapshot,
  );
  const totalStock = products.reduce(
    (sum, product) => sum + product.sizes.reduce((sizeSum, size) => sizeSum + size.stock, 0),
    0,
  );
  const sales = orders
    .filter((order) => order.status !== "PENDIENTE")
    .reduce((sum, order) => sum + order.total, 0);

  return (
    <AdminShell>
      <div className="ow-admin-page-heading">
        <div>
          <span className="ow-eyebrow ow-eyebrow-dark">LUNES, 26 DE OCTUBRE</span>
          <h1>Un buen día para crear.</h1>
          <p>Acá tenés un vistazo de lo que pasa en tu tienda.</p>
        </div>
        <Link href="/catalogo" className="ow-outline-button">Ver tienda <ArrowUpRight size={16} /></Link>
      </div>

      <div className="ow-demo-banner"><Sparkles size={16} /><span>Estás viendo datos de demostración. Los cambios se mantienen en memoria durante esta visita.</span></div>

      <section className="ow-metrics-grid" aria-label="Métricas de tienda">
        <article className="ow-metric-card">
          <div className="ow-metric-top"><span>PRODUCTOS</span><span className="ow-metric-icon"><Package size={18} /></span></div>
          <strong>{products.length}</strong><small>En el catálogo</small>
          <div className="ow-metric-foot"><span>{products.filter((product) => product.visible).length} visibles en tienda</span></div>
        </article>
        <article className="ow-metric-card">
          <div className="ow-metric-top"><span>PEDIDOS</span><span className="ow-metric-icon"><ShoppingBag size={18} /></span></div>
          <strong>{orders.length}</strong><small>En total</small>
          <div className="ow-metric-foot"><span>{orders.filter((order) => order.status === "PENDIENTE").length} necesitan atención</span></div>
        </article>
        <article className="ow-metric-card ow-metric-highlight">
          <div className="ow-metric-top"><span>VENTAS REGISTRADAS</span><span className="ow-metric-icon"><CircleDollarSign size={18} /></span></div>
          <strong>{formatARS(sales)}</strong><small>Pedidos pagados o posteriores</small>
          <div className="ow-metric-foot"><span>Datos de ejemplo</span></div>
        </article>
        <article className="ow-metric-card">
          <div className="ow-metric-top"><span>UNIDADES EN STOCK</span><span className="ow-metric-icon"><Boxes size={18} /></span></div>
          <strong>{totalStock}</strong><small>En todas las variantes</small>
          <div className="ow-metric-foot"><span>Actualizado en esta sesión</span></div>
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
          {orders.slice(0, 3).map((order) => (
            <div className="ow-recent-order" key={order.id}>
              <span className="ow-order-dot" />
              <span><strong>{order.id}</strong><small>{order.items.reduce((count, item) => count + item.quantity, 0)} artículos</small></span>
              <span className="ow-recent-order-end"><strong>{formatARS(order.total)}</strong><small>{order.status.replace("_", " ")}</small></span>
            </div>
          ))}
        </div>
      </section>
      <p className="ow-admin-disclaimer">Panel de demostración · La información no se guarda en el servidor.</p>
    </AdminShell>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, LayoutDashboard, Package, ShoppingBag, Store } from "lucide-react";
import type { ReactNode } from "react";

const navigation = [
  { href: "/admin", label: "Resumen", icon: LayoutDashboard },
  { href: "/admin/productos", label: "Productos", icon: Package },
  { href: "/admin/pedidos", label: "Pedidos", icon: ShoppingBag },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="ow-admin">
      <aside className="ow-admin-sidebar">
        <Link href="/admin" className="ow-admin-brand">
          <span className="ow-brand-mark">ow</span>
          <span>Only Wear<span className="ow-brand-caption">STUDIO</span></span>
        </Link>

        <div className="ow-admin-nav-label">GESTIÓN</div>
        <nav className="ow-admin-nav" aria-label="Administración">
          {navigation.map(({ href, label, icon: Icon }) => {
            const active = href === "/admin" ? pathname === href : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`ow-admin-nav-link${active ? " is-active" : ""}`}
              >
                <Icon size={18} strokeWidth={1.8} />
                <span>{label}</span>
                {active && <span className="ow-active-indicator" />}
              </Link>
            );
          })}
        </nav>

        <div className="ow-admin-sidebar-bottom">
          <div className="ow-sidebar-note">
            <span className="ow-sidebar-note-dot" />
            <span>Panel conectado<br /><strong>Datos en PostgreSQL</strong></span>
          </div>
          <Link href="/catalogo" className="ow-back-store">
            <Store size={17} />
            <span>Volver a la tienda</span>
            <ArrowUpRight size={15} />
          </Link>
        </div>
      </aside>

      <div className="ow-admin-main">
        <header className="ow-admin-topbar">
          <div className="ow-breadcrumb">Only Wear <span>/</span> Administración</div>
          <div className="ow-admin-profile">
            <span className="ow-avatar">OW</span>
            <span>Equipo Only Wear</span>
          </div>
        </header>
        <main className="ow-admin-content">{children}</main>
      </div>
    </div>
  );
}

export function formatARS(value: number): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(value);
}

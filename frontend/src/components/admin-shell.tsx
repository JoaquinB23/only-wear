"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import {
  ArrowUpRight,
  LayoutDashboard,
  LoaderCircle,
  Package,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Store,
} from "lucide-react";
import type { ReactNode } from "react";
import { useAuth } from "@/hooks/useAuth";

const navigation = [
  { href: "/admin", label: "Resumen", icon: LayoutDashboard },
  { href: "/admin/productos", label: "Productos", icon: Package },
  { href: "/admin/pedidos", label: "Pedidos", icon: ShoppingBag },
  { href: "/admin/personalizador", label: "Personalizador", icon: Sparkles },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const isAdmin = user?.rol === "ADMINISTRADOR";

  useEffect(() => {
    if (isLoading) return;

    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }

    if (!isAdmin) {
      router.replace("/login?motivo=permisos");
    }
  }, [isAdmin, isLoading, pathname, router, user]);

  if (isLoading || !user) {
    return (
      <AccessState
        icon={<LoaderCircle className="ow-spin" size={16} />}
        eyebrow="VERIFICANDO PERMISOS"
        title="Un momento."
        description="Estamos comprobando tu sesión antes de abrir el estudio."
      />
    );
  }

  if (!isAdmin) {
    return (
      <AccessState
        icon={<ShieldAlert size={16} />}
        eyebrow="ACCESO RESTRINGIDO"
        title="Esta sección es solo para administradores."
        description="Tu cuenta puede comprar y ver sus pedidos, pero no administrar el catálogo ni los pedidos de la tienda."
        actions={
          <>
            <Link href="/login?motivo=permisos" className="ow-primary-button">
              Ingresar con otra cuenta <ArrowUpRight size={16} />
            </Link>
            <Link href="/catalogo" className="ow-outline-button">
              Volver al catálogo
            </Link>
          </>
        }
      />
    );
  }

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
            <span>{user.nombre || user.email}</span>
          </div>
        </header>
        <main className="ow-admin-content">{children}</main>
      </div>
    </div>
  );
}

interface AccessStateProps {
  icon: ReactNode;
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
}

function AccessState({ icon, eyebrow, title, description, actions }: AccessStateProps) {
  return (
    <div className="ow-store ow-auth-page">
      <section className="ow-auth-card">
        <span className="ow-eyebrow ow-eyebrow-dark">{icon} {eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
        {actions && <div className="ow-auth-actions">{actions}</div>}
      </section>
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

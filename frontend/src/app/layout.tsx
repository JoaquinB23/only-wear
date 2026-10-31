"use client";

import React from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { SiteCart } from "@/components/site-cart";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import "./only-wear.css";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body className="ow-site-body">
        <AuthProvider>
          <SiteFrame>{children}</SiteFrame>
        </AuthProvider>
      </body>
    </html>
  );
}

function SiteFrame({ children }: { children: React.ReactNode }) {
  const [isMenuOpen, setIsMenuOpen] = React.useState(false);
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const isAdmin = user?.rol === "ADMINISTRADOR";

  function closeMenu(): void {
    setIsMenuOpen(false);
  }

  function handleLogout(): void {
    logout();
    closeMenu();
  }

  return (
    <>
      <header className="ow-header">
        <div className="ow-header-inner">
          <div className="ow-header-row">
            <Link href="/" className="ow-brand">
              Only Wear
            </Link>

            <nav className="ow-main-nav">
              <Link href="/catalogo" className="ow-nav-link">
                Catálogo
              </Link>
              <Link href="/personalizador" className="ow-nav-link">
                Personalizá
              </Link>
              {isAdmin && (
                <Link href="/admin" className="ow-nav-link">
                  Estudio
                </Link>
              )}
              {!isLoading &&
                (isAuthenticated ? (
                  <>
                    <Link href="/mis-pedidos" className="ow-nav-link">
                      Mis pedidos
                    </Link>
                    <button
                      type="button"
                      className="ow-nav-link ow-nav-logout"
                      onClick={handleLogout}
                      title={user?.email}
                    >
                      Salir
                    </button>
                  </>
                ) : (
                  <Link href="/login" className="ow-nav-link">
                    Ingresar
                  </Link>
                ))}
            </nav>

            <div className="ow-header-actions">
              <SiteCart />
            </div>

            <button
              className="ow-mobile-toggle"
              type="button"
              aria-label={isMenuOpen ? "Cerrar menú" : "Abrir menú"}
              aria-expanded={isMenuOpen}
              onClick={() => setIsMenuOpen(!isMenuOpen)}
            >
              {isMenuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>

          {isMenuOpen && (
            <div className="ow-mobile-nav">
              <nav>
                <Link
                  href="/catalogo"
                  className="ow-nav-link"
                  onClick={closeMenu}
                >
                  Catálogo
                </Link>
                <Link
                  href="/personalizador"
                  className="ow-nav-link"
                  onClick={closeMenu}
                >
                  Personalizá tu remera
                </Link>
                {isAdmin && (
                  <Link href="/admin" className="ow-nav-link" onClick={closeMenu}>
                    Estudio
                  </Link>
                )}
                {!isLoading &&
                  (isAuthenticated ? (
                    <>
                      <Link
                        href="/mis-pedidos"
                        className="ow-nav-link"
                        onClick={closeMenu}
                      >
                        Mis pedidos
                      </Link>
                      <button
                        type="button"
                        className="ow-nav-link ow-nav-logout"
                        onClick={handleLogout}
                        title={user?.email}
                      >
                        Salir
                      </button>
                    </>
                  ) : (
                    <Link href="/login" className="ow-nav-link" onClick={closeMenu}>
                      Ingresar
                    </Link>
                  ))}
              </nav>
            </div>
          )}
        </div>
      </header>

      <main className="ow-main">{children}</main>

      <footer className="ow-footer">
        <div className="ow-footer-inner">
          <div>
            <Link href="/catalogo" className="ow-footer-brand">
              Only Wear
            </Link>
            <p>
              © {new Date().getFullYear()} Only Wear. Todos los derechos
              reservados.
            </p>
          </div>
          <span>RESISTENCIA, CHACO, ARGENTINA</span>
        </div>
      </footer>
    </>
  );
}

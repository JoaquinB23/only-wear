"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, MessageCircle, X } from "lucide-react";
import { SiteCart } from "@/components/site-cart";
import { useAuth } from "@/hooks/useAuth";
import { MOSTRAR_LEGALES } from "@/lib/negocio";
import { whatsappNegocio } from "@/lib/whatsapp";

export function SiteFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  function currentPage(href: string) {
    if (pathname === href) return "page";
    if (pathname.startsWith(href + "/")) return "location";
    return undefined;
  }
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
            <Link href="/" aria-current={currentPage("/")} className="ow-brand">
              <img className="ow-wordmark" src="/img/only-wear-marca.webp" alt="Only Wear" />
            </Link>

            <nav className="ow-main-nav">
              <Link href="/catalogo" aria-current={currentPage("/catalogo")} className="ow-nav-link">
                Catálogo
              </Link>
              <Link href="/personalizador" aria-current={currentPage("/personalizador")} className="ow-nav-link">
                Personalizá
              </Link>
              {isAdmin && (
                <Link href="/admin" aria-current={currentPage("/admin")} className="ow-nav-link">
                  Estudio
                </Link>
              )}
              {!isLoading &&
                (isAuthenticated ? (
                  <>
                    <Link href="/mis-pedidos" aria-current={currentPage("/mis-pedidos")} className="ow-nav-link">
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
                  <Link href="/login" aria-current={currentPage("/login")} className="ow-nav-link">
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
                  aria-current={currentPage("/catalogo")}
                  className="ow-nav-link"
                  onClick={closeMenu}
                >
                  Catálogo
                </Link>
                <Link
                  href="/personalizador"
                  aria-current={currentPage("/personalizador")}
                  className="ow-nav-link"
                  onClick={closeMenu}
                >
                  Personalizá tu remera
                </Link>
                {isAdmin && (
                  <Link href="/admin" aria-current={currentPage("/admin")} className="ow-nav-link" onClick={closeMenu}>
                    Estudio
                  </Link>
                )}
                {!isLoading &&
                  (isAuthenticated ? (
                    <>
                      <Link
                        href="/mis-pedidos"
                        aria-current={currentPage("/mis-pedidos")}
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
                    <Link href="/login" aria-current={currentPage("/login")} className="ow-nav-link" onClick={closeMenu}>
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
            <p>
              © {new Date().getFullYear()} Only Wear. Todos los derechos
              reservados.
            </p>
          </div>
          <nav aria-label="Ayuda y condiciones">
            <Link href="/arrepentimiento" className="ow-outline-button">BOTÓN DE ARREPENTIMIENTO</Link>
            <a href={whatsappNegocio()} target="_blank" rel="noreferrer">
              <MessageCircle size={15} /> Escribinos por WhatsApp
            </a>
            {MOSTRAR_LEGALES && (
              <>
                <Link href="/terminos">Términos y condiciones</Link>
                <Link href="/privacidad">Privacidad</Link>
              </>
            )}
          </nav>
          <span>RESISTENCIA, CHACO, ARGENTINA</span>
        </div>
      </footer>
    </>
  );
}

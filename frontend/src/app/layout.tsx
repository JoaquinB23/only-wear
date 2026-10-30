"use client";

import React from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { SiteCart } from "@/components/site-cart";
import "./only-wear.css";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isMenuOpen, setIsMenuOpen] = React.useState(false);

  return (
    <html lang="es">
      <body className="ow-site-body">
        <header className="ow-header">
          <div className="ow-header-inner">
            <div className="ow-header-row">
              <Link href="/" className="ow-brand">
                Only Wear
              </Link>

              <nav className="ow-main-nav">
                <Link
                  href="/catalogo"
                  className="ow-nav-link"
                >
                  Catálogo
                </Link>
                <Link href="/personalizador" className="ow-nav-link">
                  Personalizá
                </Link>
                <Link
                  href="/admin"
                  className="ow-nav-link"
                >
                  Estudio
                </Link>
                <Link href="/login" className="ow-nav-link">
                  Ingresar
                </Link>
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
                    onClick={() => setIsMenuOpen(false)}
                  >
                    Catálogo
                  </Link>
                  <Link
                    href="/personalizador"
                    className="ow-nav-link"
                    onClick={() => setIsMenuOpen(false)}
                  >
                    Personalizá tu remera
                  </Link>
                  <Link
                    href="/admin"
                    className="ow-nav-link"
                    onClick={() => setIsMenuOpen(false)}
                  >
                    Estudio
                  </Link>
                  <Link
                    href="/login"
                    className="ow-nav-link"
                    onClick={() => setIsMenuOpen(false)}
                  >
                    Ingresar
                  </Link>
                </nav>
              </div>
            )}
          </div>
        </header>

        <main className="ow-main">
          {children}
        </main>

        <footer className="ow-footer">
          <div className="ow-footer-inner">
            <div>
              <Link href="/catalogo" className="ow-footer-brand">Only Wear</Link>
              <p>
                  © {new Date().getFullYear()} Only Wear. Todos los derechos reservados.
              </p>
            </div>
            <span>RESISTENCIA, CHACO, ARGENTINA</span>
          </div>
        </footer>
      </body>
    </html>
  );
}

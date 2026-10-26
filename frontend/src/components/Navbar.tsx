'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useCartStore } from '../store/useCartStore';

export default function Navbar() {
  const [mounted, setMounted] = useState(false);
  const openCart = useCartStore((state) => state.openCart);
  const totalItems = useCartStore((state) => state.totalItems());

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <header className="navbar">
      <div className="navbar-container">
        {/* Logo */}
        <Link href="/" className="navbar-logo">
          <div className="logo-img-wrapper">
            <img src="/img/logo.png" alt="Only-Wear Digital Apparel" className="navbar-logo-img" />
          </div>
          <span className="logo-text">ONLY<span className="logo-accent">WEAR</span></span>
          <span className="badge-neon">2D Studio</span>
        </Link>

        {/* Navegación central */}
        <nav className="navbar-nav">
          <Link href="/" className="nav-link active">
            Personalizador 2D
          </Link>
          <Link href="/catalogo" className="nav-link">
            Catálogo
          </Link>
          <a
            href="http://localhost:3001/api"
            target="_blank"
            rel="noopener noreferrer"
            className="nav-link nav-link-muted"
          >
            API Swagger ↗
          </a>
        </nav>

        {/* Acciones derechas */}
        <div className="navbar-actions">
          {/* Botón Carrito */}
          <button
            onClick={openCart}
            className="cart-btn"
            aria-label="Abrir Carrito de Compras"
          >
            <svg
              className="cart-icon"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"
              />
            </svg>
            <span className="cart-text">Carrito</span>
            {mounted && totalItems > 0 && (
              <span className="cart-badge">{totalItems}</span>
            )}
          </button>

          {/* Botón de Acceso / Login */}
          <Link href="/login" className="login-btn">
            Iniciar Sesión
          </Link>
        </div>
      </div>
    </header>
  );
}

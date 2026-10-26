export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-container">
        <div className="footer-col">
          <div className="footer-logo">
            <span className="logo-text">ONLY<span className="logo-accent">WEAR</span></span>
          </div>
          <p className="footer-desc">
            Plataforma de indumentaria urbana y personalización de remeras con tecnología 2D en tiempo real.
          </p>
        </div>

        <div className="footer-col">
          <h4 className="footer-title">Navegación</h4>
          <ul className="footer-links">
            <li><a href="/">Personalizador 2D</a></li>
            <li><a href="/catalogo">Catálogo de Productos</a></li>
            <li><a href="http://localhost:3001/api" target="_blank" rel="noopener noreferrer">Documentación API</a></li>
          </ul>
        </div>

        <div className="footer-col">
          <h4 className="footer-title">Medios de Pago</h4>
          <div className="payment-badges">
            <span className="badge-pill">Mercado Pago</span>
            <span className="badge-pill">Tarjetas Débito / Crédito</span>
            <span className="badge-pill">Transferencia</span>
          </div>
          <p className="footer-security">
            🔒 Checkout 100% seguro con validación de stock y precios en el servidor.
          </p>
        </div>
      </div>

      <div className="footer-bottom">
        <p>© {new Date().getFullYear()} Only-Wear Inc. - Proyecto Final Integrador (TFI).</p>
      </div>
    </footer>
  );
}

import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function NotFound() {
  return (
    <div className="ow-store ow-auth-page">
      <section className="ow-auth-card">
        <span className="ow-eyebrow ow-eyebrow-dark">ERROR 404</span>
        <h1>No encontramos esta página.</h1>
        <p>El enlace puede estar mal escrito o la página ya no existe.</p>
        <div className="ow-auth-actions">
          <Link href="/catalogo" className="ow-primary-button">
            Ver el catálogo <ArrowRight size={16} />
          </Link>
          <Link href="/" className="ow-outline-button">Volver al inicio</Link>
        </div>
      </section>
    </div>
  );
}

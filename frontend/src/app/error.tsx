"use client";

import { useEffect } from "react";
import { whatsappNegocio } from "@/lib/whatsapp";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="ow-store ow-auth-page">
      <section className="ow-auth-card" role="alert">
        <span className="ow-eyebrow ow-eyebrow-dark">ALGO FALLÓ</span>
        <h1>No pudimos mostrar esta página.</h1>
        <p>Probá de nuevo. Si vuelve a pasar, escribinos.</p>
        <div className="ow-auth-actions">
          <button type="button" className="ow-primary-button" onClick={reset}>Reintentar</button>
          <a className="ow-outline-button" href={whatsappNegocio("Hola, tuve un problema con la página de Only Wear.")} target="_blank" rel="noreferrer">
            Escribir por WhatsApp
          </a>
        </div>
      </section>
    </div>
  );
}

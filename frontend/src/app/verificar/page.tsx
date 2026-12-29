"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, LoaderCircle, Mail } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { errorMessage } from "@/lib/api-errors";
import { recargarAlCambiarEnlace, tomarTokenDelEnlace } from "@/lib/token-enlace";
import { apiService } from "@/services/api";

export default function VerificarPage() {
  const { refresh } = useAuth();
  const started = useRef(false);
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => recargarAlCambiarEnlace(), []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const token = tomarTokenDelEnlace();
    if (!token) {
      setErrorMsg("El enlace está incompleto. Abrilo de nuevo desde el mail.");
      setStatus("error");
      return;
    }
    apiService
      .verificarCuenta(token)
      .then(async () => {
        setStatus("ok");
        await refresh();
      })
      .catch((error: unknown) => {
        setErrorMsg(errorMessage(error));
        setStatus("error");
      });
  }, [refresh]);

  return (
    <div className="ow-store ow-auth-page">
      <section className="ow-auth-card" aria-live="polite">
        <span className="ow-eyebrow ow-eyebrow-dark">
          {status === "loading" ? <LoaderCircle className="ow-spin" size={14} /> : <Mail size={14} />} CUENTA ONLY WEAR
        </span>
        {status === "loading" && <h1>Confirmando tu correo.</h1>}
        {status === "ok" && (
          <>
            <h1>Correo confirmado.</h1>
            <p>Ya podés comprar. Te avisamos por mail cada vez que tu pedido avance.</p>
            <div className="ow-auth-actions">
              <Link href="/checkout" className="ow-primary-button">
                Ir a mi compra <ArrowRight size={16} />
              </Link>
              <Link href="/catalogo" className="ow-outline-button">Ver el catálogo</Link>
            </div>
          </>
        )}
        {status === "error" && (
          <>
            <h1>No pudimos confirmarlo.</h1>
            <div className="ow-notice ow-error-notice" role="alert">{errorMsg}</div>
            <p>Desde tu cuenta podés pedir otro mail.</p>
            <Link href="/login" className="ow-primary-button">
              Ir a mi cuenta <ArrowRight size={16} />
            </Link>
          </>
        )}
      </section>
    </div>
  );
}

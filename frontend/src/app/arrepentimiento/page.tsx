"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Check, LoaderCircle } from "lucide-react";
import { errorMessage } from "@/lib/api-errors";
import { whatsappNegocio } from "@/lib/whatsapp";
import { apiService } from "@/services/api";

export default function ArrepentimientoPage() {
  const [email, setEmail] = useState("");
  const [numeroPedido, setNumeroPedido] = useState("");
  const [comentario, setComentario] = useState("");
  const [codigo, setCodigo] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    setNumeroPedido(new URLSearchParams(window.location.search).get("pedido")?.slice(0, 40) ?? "");
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setIsLoading(true);
    setErrorMsg("");
    try {
      const result = await apiService.crearArrepentimiento({ email, numeroPedido, comentario });
      setCodigo(result.codigo);
    } catch (error) {
      setErrorMsg(errorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="ow-store ow-auth-page">
      <section className="ow-auth-card">
        {codigo ? (
          <>
            <span className="ow-eyebrow ow-eyebrow-dark"><Check size={14} /> SOLICITUD REGISTRADA</span>
            <h1 role="status">{codigo}</h1>
            <p>Guardá este código: identifica tu solicitud. Te contactamos para coordinar la devolución.</p>
            <a
              className="ow-primary-button"
              href={whatsappNegocio(`Hola, me arrepentí de una compra. Mi código es ${codigo}.`)}
              target="_blank"
              rel="noreferrer"
            >
              Seguir por WhatsApp <ArrowRight size={16} />
            </a>
          </>
        ) : (
          <>
            <h1>Botón de arrepentimiento</h1>
            <p>
              Podés arrepentirte de una compra dentro de los 10 días corridos desde que la recibiste o desde que
              hiciste el pedido, lo que ocurra último. No necesitás iniciar sesión.
            </p>
            {errorMsg && (
              <div className="ow-notice ow-error-notice" role="alert">
                <span>
                  {errorMsg}{" "}
                  <a href={whatsappNegocio("Hola, me arrepentí de una compra y no puedo usar el formulario.")} target="_blank" rel="noreferrer">
                    También podés pedirlo por WhatsApp.
                  </a>
                </span>
              </div>
            )}
            <form className="ow-product-form ow-auth-form" onSubmit={(event) => void handleSubmit(event)}>
              <label>
                Correo electrónico
                <input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
              </label>
              <label>
                Número de pedido (opcional)
                <input type="text" maxLength={40} placeholder="Ej. #1a2b3c4d" value={numeroPedido} onChange={(event) => setNumeroPedido(event.target.value)} />
              </label>
              <label>
                Comentario (opcional)
                <textarea rows={3} maxLength={1000} value={comentario} onChange={(event) => setComentario(event.target.value)} />
              </label>
              <button type="submit" className="ow-primary-button" disabled={isLoading}>
                {isLoading ? <LoaderCircle className="ow-spin" size={16} /> : <ArrowRight size={16} />} Quiero arrepentirme
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}

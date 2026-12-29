"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Check, LoaderCircle, LockKeyhole } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { errorMessage } from "@/lib/api-errors";
import { recargarAlCambiarEnlace, tomarTokenDelEnlace } from "@/lib/token-enlace";
import { apiService } from "@/services/api";

/** Sin token pide el correo; con el token del mail, la contraseña nueva. */
export default function RecuperarPage() {
  const { refresh } = useAuth();
  const [token, setToken] = useState("");
  const [value, setValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [done, setDone] = useState<"" | "sent" | "changed">("");

  useEffect(() => recargarAlCambiarEnlace(), []);

  useEffect(() => {
    const received = tomarTokenDelEnlace();
    if (received) setToken(received);
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setIsLoading(true);
    setErrorMsg("");
    try {
      if (token) {
        await apiService.restablecerPassword(token, value);
        await refresh();
        setDone("changed");
      } else {
        await apiService.recuperarCuenta(value.trim());
        setDone("sent");
      }
    } catch (error) {
      setErrorMsg(errorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }

  function askAgain(): void {
    setToken("");
    setValue("");
    setErrorMsg("");
  }

  return (
    <div className="ow-store ow-auth-page">
      <section className="ow-auth-card">
        <span className="ow-eyebrow ow-eyebrow-dark">
          {done ? <Check size={14} /> : <LockKeyhole size={14} />} CUENTA ONLY WEAR
        </span>

        {done === "sent" && (
          <>
            <h1>Revisá tu correo.</h1>
            <p role="status">
              Si hay una cuenta con <strong>{value.trim()}</strong>, te enviamos un enlace para cambiar la
              contraseña. Vence en 1 hora. Si no lo ves, revisá el correo no deseado.
            </p>
          </>
        )}

        {done === "changed" && (
          <>
            <h1>Contraseña cambiada.</h1>
            <p role="status">Ya iniciaste sesión. Cerramos las demás sesiones abiertas de tu cuenta.</p>
            <Link href="/catalogo" className="ow-primary-button">
              Ir al catálogo <ArrowRight size={16} />
            </Link>
          </>
        )}

        {!done && (
          <>
            <h1>{token ? "Elegí una contraseña nueva." : "Recuperá tu cuenta."}</h1>
            <p>
              {token
                ? "Usá al menos 8 caracteres."
                : "Ingresá el correo de tu cuenta y te enviamos un enlace para cambiar la contraseña."}
            </p>
            {errorMsg && <div className="ow-notice ow-error-notice" role="alert">{errorMsg}</div>}
            <form className="ow-product-form ow-auth-form" onSubmit={(event) => void handleSubmit(event)}>
              <label key={token ? "password" : "email"}>
                {token ? "Contraseña nueva" : "Correo electrónico"}
                <input
                  type={token ? "password" : "email"}
                  required
                  minLength={token ? 8 : undefined}
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                  autoComplete={token ? "new-password" : "email"}
                />
              </label>
              <button type="submit" className="ow-primary-button" disabled={isLoading}>
                {isLoading ? <LoaderCircle className="ow-spin" size={16} /> : <ArrowRight size={16} />}
                {token ? "Guardar contraseña" : "Enviar enlace"}
              </button>
              {token && errorMsg && (
                <button type="button" className="ow-outline-button" onClick={askAgain}>
                  Pedir un enlace nuevo
                </button>
              )}
            </form>
          </>
        )}

        <div className="ow-auth-footer">
          <Link href="/login">← Volver a mi cuenta</Link>
        </div>
      </section>
    </div>
  );
}

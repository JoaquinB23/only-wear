"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Check, LoaderCircle, LogOut, ShieldCheck } from "lucide-react";
import { apiService, clearToken, getToken } from "@/services/api";

type Mode = "login" | "register";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nombre, setNombre] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [hasSession, setHasSession] = useState(false);

  useEffect(() => {
    setHasSession(Boolean(getToken()));
  }, []);

  function changeMode(nextMode: Mode): void {
    setMode(nextMode);
    setErrorMsg("");
    setSuccessMsg("");
  }

  function nextPath(): string {
    if (typeof window === "undefined") return "/";
    const next = new URLSearchParams(window.location.search).get("next");
    return next && next.startsWith("/") ? next : "/";
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setIsLoading(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      if (mode === "login") {
        await apiService.login({ email: email.trim(), password });
      } else {
        await apiService.register({
          email: email.trim(),
          password,
          ...(nombre.trim() ? { nombre: nombre.trim() } : {}),
        });
      }
      setHasSession(true);
      setSuccessMsg(
        mode === "login"
          ? "Sesión iniciada. Redirigiendo..."
          : "Cuenta creada. Redirigiendo...",
      );
      router.push(nextPath());
      router.refresh();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : "Error de conexión con el backend.");
    } finally {
      setIsLoading(false);
    }
  }

  function handleLogout(): void {
    clearToken();
    setHasSession(false);
    setSuccessMsg("Sesión cerrada.");
  }

  if (hasSession) {
    return (
      <div className="ow-store ow-auth-page">
        <section className="ow-auth-card">
          <span className="ow-eyebrow ow-eyebrow-dark">
            <ShieldCheck size={14} /> SESIÓN ACTIVA
          </span>
          <h1>Ya iniciaste sesión.</h1>
          <p>Tu token JWT está guardado en este navegador y se envía al backend en cada compra.</p>
          <div className="ow-auth-actions">
            <Link href="/catalogo" className="ow-primary-button">
              Ir al catálogo <ArrowRight size={16} />
            </Link>
            <button type="button" className="ow-outline-button" onClick={handleLogout}>
              <LogOut size={16} /> Cerrar sesión
            </button>
          </div>
          {successMsg && <p className="ow-auth-success"><Check size={15} />{successMsg}</p>}
        </section>
      </div>
    );
  }

  return (
    <div className="ow-store ow-auth-page">
      <section className="ow-auth-card">
        <span className="ow-eyebrow ow-eyebrow-dark">
          <ShieldCheck size={14} /> CUENTA ONLY WEAR
        </span>
        <h1>{mode === "login" ? "Ingresá a tu cuenta." : "Creá tu cuenta."}</h1>
        <p>
          Necesitás una cuenta para confirmar pedidos y pagar con Mercado Pago.
        </p>

        <div className="ow-auth-tabs" role="tablist" aria-label="Ingresar o registrarse">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            className={mode === "login" ? "is-selected" : ""}
            onClick={() => changeMode("login")}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "register"}
            className={mode === "register" ? "is-selected" : ""}
            onClick={() => changeMode("register")}
          >
            Crear cuenta
          </button>
        </div>

        {errorMsg && <div className="ow-notice ow-error-notice" role="alert">{errorMsg}</div>}
        {successMsg && <div className="ow-notice" role="status"><Check size={16} />{successMsg}</div>}

        <form className="ow-product-form ow-auth-form" onSubmit={(event) => void handleSubmit(event)}>
          {mode === "register" && (
            <label>
              Nombre (opcional)
              <input
                type="text"
                value={nombre}
                onChange={(event) => setNombre(event.target.value)}
                placeholder="Ej. Juan Pérez"
                autoComplete="name"
              />
            </label>
          )}

          <label>
            Correo electrónico
            <input
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="tu@email.com"
              autoComplete="email"
            />
          </label>

          <label>
            Contraseña
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Mínimo 8 caracteres"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
            />
          </label>

          <button type="submit" className="ow-primary-button" disabled={isLoading}>
            {isLoading ? <LoaderCircle className="ow-spin" size={16} /> : <ArrowRight size={16} />}
            {isLoading
              ? "Conectando..."
              : mode === "login"
                ? "Entrar a mi cuenta"
                : "Registrarme"}
          </button>
        </form>

        <div className="ow-auth-footer">
          <Link href="/catalogo">← Volver al catálogo</Link>
        </div>
      </section>
    </div>
  );
}

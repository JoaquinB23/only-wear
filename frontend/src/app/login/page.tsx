"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Check, LoaderCircle, LogOut, ShieldCheck, Store } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { VerificarCorreo } from "@/components/verificar-correo";
import { MOSTRAR_LEGALES } from "@/lib/negocio";
import { errorMessage } from "@/lib/api-errors";
import { ApiError, apiService } from "@/services/api";

type Mode = "login" | "register";

const roleLabels: Record<string, string> = {
  CLIENTE: "Cliente",
  ADMINISTRADOR: "Administrador",
  VENDEDOR: "Vendedor",
};

export default function LoginPage() {
  const router = useRouter();
  const { user, isLoading: isAuthLoading, refresh, logout } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nombre, setNombre] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    const motivo = new URLSearchParams(window.location.search).get("motivo");
    if (motivo === "permisos") {
      setErrorMsg(
        "Necesitás una cuenta de administrador para entrar al estudio. Si ya iniciaste sesión con otra cuenta, cerrá la sesión e ingresá con la cuenta correcta.",
      );
    }
  }, []);

  function changeMode(nextMode: Mode): void {
    setMode(nextMode);
    setErrorMsg("");
    setSuccessMsg("");
  }

  function nextPath(): string {
    if (typeof window === "undefined") return "/";
    const next = new URLSearchParams(window.location.search).get("next");
    // Solo rutas internas: "//otro-sitio" también empieza con "/".
    return next && /^\/(?![/\\])/.test(next) ? next : "/";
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

      // Refresca el contexto para que el navbar y los guards vean el rol real.
      await refresh();
      setSuccessMsg(
        mode === "login"
          ? "Sesión iniciada. Redirigiendo..."
          : "Cuenta creada. Redirigiendo...",
      );
      router.push(nextPath());
      router.refresh();
    } catch (error) {
      // Acá un 401 son credenciales inválidas, no una sesión vencida.
      setErrorMsg(error instanceof ApiError ? error.message : errorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }

  function handleLogout(): void {
    logout();
    setSuccessMsg("Sesión cerrada. Podés ingresar con otra cuenta.");
    setErrorMsg("");
  }

  if (isAuthLoading) {
    return (
      <div className="ow-store ow-auth-page">
        <section className="ow-auth-card">
          <span className="ow-eyebrow ow-eyebrow-dark">
            <LoaderCircle className="ow-spin" size={14} /> VERIFICANDO SESIÓN
          </span>
          <h1>Un momento.</h1>
          <p>Estamos comprobando tu sesión guardada en este navegador.</p>
        </section>
      </div>
    );
  }

  if (user) {
    const isAdmin = user.rol === "ADMINISTRADOR";

    return (
      <div className="ow-store ow-auth-page">
        <section className="ow-auth-card">
          <span className="ow-eyebrow ow-eyebrow-dark">
            <ShieldCheck size={14} /> SESIÓN ACTIVA
          </span>
          <h1>Ya iniciaste sesión.</h1>
          <p>
            Estás como <strong>{user.nombre || user.email}</strong> (
            {roleLabels[user.rol] ?? user.rol}).
          </p>

          {errorMsg && (
            <div className="ow-notice ow-error-notice" role="alert">
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <p className="ow-auth-success">
              <Check size={15} />
              {successMsg}
            </p>
          )}

          {user.debeVerificarEmail && <VerificarCorreo />}

          <div className="ow-auth-actions">
            {isAdmin ? (
              <Link href="/admin" className="ow-primary-button">
                Ir al estudio <ArrowRight size={16} />
              </Link>
            ) : (
              <Link href="/catalogo" className="ow-primary-button">
                Ir al catálogo <ArrowRight size={16} />
              </Link>
            )}
            <Link href="/mis-pedidos" className="ow-outline-button">
              <Store size={16} /> Mis pedidos
            </Link>
            <button type="button" className="ow-outline-button" onClick={handleLogout}>
              <LogOut size={16} /> Cerrar sesión
            </button>
          </div>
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

          {mode === "register" && MOSTRAR_LEGALES && (
              <p className="ow-form-note">
                <span>
                  Al crear la cuenta, aceptás los <Link href="/terminos">términos</Link> y la{" "}
                  <Link href="/privacidad">política de privacidad</Link>.
                </span>
              </p>
            )}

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
          {mode === "login" && <Link href="/recuperar">¿Olvidaste tu contraseña?</Link>}
          <Link href="/catalogo">← Volver al catálogo</Link>
        </div>
      </section>
    </div>
  );
}

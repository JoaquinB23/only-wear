"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, LoaderCircle, LockKeyhole, MessageCircle, ShoppingBag } from "lucide-react";
import { VerificarCorreo } from "@/components/verificar-correo";
import { useAuth } from "@/hooks/useAuth";
import { ZONA_NOMBRE, estaEnZona, validarEntregaYPago } from "@/lib/checkout-rules";
import { whatsappNegocio } from "@/lib/whatsapp";
import { errorMessage } from "@/lib/api-errors";
import { ApiError, apiService, clearToken, getToken } from "@/services/api";
import { useCartStore } from "@/store/cart-store";
import type { MetodoPago, Pedido, TipoEntrega } from "@/types";

const currency = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function CheckoutPage() {
  const items = useCartStore((state) => state.items);
  const clearCart = useCartStore((state) => state.clearCart);

  const { user, refresh } = useAuth();
  const [hasSession, setHasSession] = useState(false);
  const [metodoPago, setMetodoPago] = useState<MetodoPago>("MERCADO_PAGO");
  const [tipoEntrega, setTipoEntrega] = useState<TipoEntrega>("ENCUENTRO_LOCAL");
  const [localidad, setLocalidad] = useState(ZONA_NOMBRE);
  const [direccion, setDireccion] = useState("");
  const [telefono, setTelefono] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [createdOrder, setCreatedOrder] = useState<Pedido | null>(null);

  useEffect(() => {
    setHasSession(Boolean(getToken()));
  }, []);

  const total = useMemo(
    () => items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [items],
  );

  const needsAddress = tipoEntrega === "ENVIO_EN_EL_DIA";
  const cashRequiresPickup = metodoPago === "EFECTIVO";

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setErrorMsg("");

    if (items.length === 0) {
      setErrorMsg("Tu carrito está vacío.");
      return;
    }

    const invalidItem = items.find((item) =>
      item.kind === "CATALOGO"
        ? !item.talleProductoId || !UUID_PATTERN.test(item.talleProductoId)
        : !item.disenioPersonalizadoId ||
          !UUID_PATTERN.test(item.disenioPersonalizadoId),
    );
    if (invalidItem) {
      setErrorMsg(
        invalidItem.kind === "CATALOGO"
          ? `"${invalidItem.title}" no tiene un talle válido del catálogo. Quitalo y volvé a agregarlo desde el catálogo.`
          : `"${invalidItem.title}" no tiene un diseño guardado. Quitalo y volvé a personalizarlo con la sesión iniciada.`,
      );
      return;
    }

    // RN-02/RN-03: el servidor valida igual, pero avisamos antes de crear el pedido.
    const ruleError = validarEntregaYPago({
      metodoPago,
      tipoEntrega,
      localidad,
      direccion,
    });
    if (ruleError) {
      setErrorMsg(ruleError);
      return;
    }

    const telefonoContacto = telefono.replace(/[\s().-]/g, "");
    if (!/^\+?\d{10,15}$/.test(telefonoContacto)) {
      setErrorMsg("Ingresá un teléfono de contacto con el código de área, por ejemplo 362 412-3456.");
      return;
    }
    setIsSubmitting(true);
    try {
      const pedido = await apiService.createCheckout({
        items: items.map((item) =>
          item.kind === "PERSONALIZADO"
            ? {
                tipo: "PERSONALIZADO" as const,
                disenioPersonalizadoId: item.disenioPersonalizadoId as string,
                cantidad: item.quantity,
              }
            : {
                tipo: "CATALOGO" as const,
                talleProductoId: item.talleProductoId as string,
                cantidad: item.quantity,
              },
        ),
        metodoPago,
        tipoEntrega,
        localidad: localidad.trim(),
        telefonoContacto,
        ...(direccion.trim() ? { direccion: direccion.trim() } : {}),
      });

      if (metodoPago === "MERCADO_PAGO") {
        const preference = await apiService.createPreference(pedido.id);
        const checkoutUrl = preference.initPoint ?? preference.sandboxInitPoint;
        if (!checkoutUrl) {
          throw new Error("Mercado Pago no devolvió un link de pago.");
        }
        clearCart();
        window.location.assign(checkoutUrl);
        return;
      }

      clearCart();
      setCreatedOrder(pedido);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        clearToken();
        setHasSession(false);
      }
      if (error instanceof ApiError && error.status === 403) {
        // Falta confirmar el correo: refrescar la cuenta muestra el aviso.
        setErrorMsg(error.message);
        void refresh();
        return;
      }
      setErrorMsg(errorMessage(error, "No se pudo crear el pedido."));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (createdOrder) {
    return (
      <div className="ow-store ow-checkout-page">
        <section className="ow-checkout-success">
          <span className="ow-checkout-success-icon"><Check size={26} /></span>
          <h1>Pedido confirmado.</h1>
          <p>
            Guardamos tu pedido <strong>#{createdOrder.id.slice(0, 8)}</strong> por{" "}
            {currency.format(Number(createdOrder.total))}. Te contactamos para coordinar el
            pago en efectivo y la entrega.
          </p>
          <div className="ow-auth-actions">
            <a
              className="ow-primary-button"
              href={whatsappNegocio(`Hola, hice el pedido #${createdOrder.id.slice(0, 8)} y quiero coordinar el pago y la entrega.`)}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={16} /> Coordinar por WhatsApp
            </a>
            <Link href="/catalogo" className="ow-outline-button">
              Seguir comprando
            </Link>
            <Link href="/" className="ow-outline-button">
              Volver al inicio
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="ow-store ow-checkout-page">
      <Link href="/catalogo" className="ow-back-link">
        <ArrowLeft size={16} /> Volver al catálogo
      </Link>

      <header className="ow-checkout-heading">
        <span className="ow-eyebrow ow-eyebrow-dark">FINALIZAR COMPRA</span>
        <h1>Confirmá tu pedido.</h1>
        <p>Revisá los productos y elegí cómo pagar y recibir tu compra.</p>
      </header>

      {items.length === 0 ? (
        <div className="ow-empty-state">
          <ShoppingBag size={27} />
          <h3>Tu carrito está vacío.</h3>
          <p>Agregá una prenda del catálogo o personalizá una remera para continuar.</p>
          <Link href="/catalogo" className="ow-primary-button">
            Ir al catálogo <ArrowRight size={16} />
          </Link>
        </div>
      ) : (
        <div className="ow-checkout-layout">
          <section className="ow-checkout-summary">
            <h2>Resumen</h2>
            <div className="ow-checkout-items">
              {items.map((item) => (
                <article key={item.id} className="ow-checkout-item">
                  {item.image ? (
                    <img src={item.image} alt="" />
                  ) : (
                    <div className="ow-cart-item-placeholder" aria-hidden="true">OW</div>
                  )}
                  <div>
                    <strong>{item.title}</strong>
                    <span>
                      {item.kind === "PERSONALIZADO" ? "Personalizada" : "Catálogo"} · Talle{" "}
                      {item.size} · x{item.quantity}
                    </span>
                  </div>
                  <strong>{currency.format(item.price * item.quantity)}</strong>
                </article>
              ))}
            </div>
            <div className="ow-checkout-total">
              <span>Total estimado</span>
              <strong>{currency.format(total)}</strong>
            </div>
          </section>

          <section className="ow-checkout-form-card">
            {!hasSession ? (
              <div className="ow-checkout-login">
                <LockKeyhole size={24} />
                <h2>Necesitás iniciar sesión.</h2>
                <p>Así podés seguir el estado de tu pedido desde tu cuenta.</p>
                <Link href="/login?next=/checkout" className="ow-primary-button">
                  Ingresar o registrarme <ArrowRight size={16} />
                </Link>
              </div>
            ) : user?.debeVerificarEmail ? (
              <VerificarCorreo />
            ) : (
              <form className="ow-product-form" onSubmit={(event) => void handleSubmit(event)}>
                <h2>Datos de entrega y pago</h2>

                <label>
                  Método de pago
                  <select
                    value={metodoPago}
                    onChange={(event) => {
                      const value = event.target.value as MetodoPago;
                      setMetodoPago(value);
                      if (value === "EFECTIVO") setTipoEntrega("ENCUENTRO_LOCAL");
                    }}
                  >
                    <option value="MERCADO_PAGO">Mercado Pago (Checkout Pro)</option>
                    <option value="EFECTIVO">Efectivo (encuentro local)</option>
                  </select>
                </label>

                <label>
                  Tipo de entrega
                  <select
                    value={tipoEntrega}
                    onChange={(event) => setTipoEntrega(event.target.value as TipoEntrega)}
                  >
                    <option value="ENCUENTRO_LOCAL">Encuentro local</option>
                    <option value="ENVIO_EN_EL_DIA">Envío en el día</option>
                  </select>
                </label>

                <label>
                  Localidad
                  <input
                    type="text"
                    required
                    value={localidad}
                    onChange={(event) => setLocalidad(event.target.value)}
                    placeholder={ZONA_NOMBRE}
                  />
                </label>

                <label>
                  Teléfono de contacto
                  <input
                    type="tel"
                    required
                    autoComplete="tel"
                    value={telefono}
                    onChange={(event) => setTelefono(event.target.value)}
                    placeholder="Ej. 362 412-3456"
                  />
                </label>

                {needsAddress && (
                  <label>
                    Dirección de entrega
                    <input
                      type="text"
                      required
                      value={direccion}
                      onChange={(event) => setDireccion(event.target.value)}
                      placeholder="Calle, número, piso"
                    />
                  </label>
                )}

                {cashRequiresPickup && (
                  <p className="ow-form-note">
                    El pago en efectivo es solo con encuentro local.
                  </p>
                )}
                <p className={`ow-form-note${localidad.trim() && !estaEnZona(localidad) ? " ow-form-note-error" : ""}`}>
                  Por ahora solo vendemos y entregamos en {ZONA_NOMBRE}.
                </p>

                {errorMsg && (
                  <div className="ow-notice ow-error-notice" role="alert">{errorMsg}</div>
                )}

                <button type="submit" className="ow-primary-button" disabled={isSubmitting}>
                  {isSubmitting ? <LoaderCircle className="ow-spin" size={16} /> : <LockKeyhole size={16} />}
                  {isSubmitting
                    ? "Creando pedido..."
                    : metodoPago === "MERCADO_PAGO"
                      ? "Ir a pagar con Mercado Pago"
                      : "Confirmar pedido en efectivo"}
                </button>
              </form>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

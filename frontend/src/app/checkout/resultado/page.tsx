"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Check, Clock3, LoaderCircle, X } from "lucide-react";
import { errorMessage } from "@/lib/api-errors";
import { apiService, getToken } from "@/services/api";
import type { EstadoPedido } from "@/types";

type ResultState =
  | { kind: "loading" }
  | { kind: "login"; href: string }
  | { kind: "rejected" }
  | { kind: "ok"; estado: EstadoPedido; estadoPago: string }
  | { kind: "pending"; estadoPago: string }
  | { kind: "cancelado"; estadoPago: string }
  | { kind: "error"; message: string };

// Un pedido que ya avanzó después del pago también cuenta como pago confirmado.
const ESTADOS_PAGADOS: EstadoPedido[] = ["PAGADO", "EN_PRODUCCION", "ENVIADO", "ENTREGADO"];

export default function CheckoutResultPage() {
  const [result, setResult] = useState<ResultState>({ kind: "loading" });
  const [paymentId, setPaymentId] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("payment_id") ?? params.get("collection_id") ?? "";
    const pedido = params.get("pedido") ?? params.get("external_reference") ?? "";
    const tienePago = /^\d+$/.test(id);
    setPaymentId(id);

    if (!tienePago && !pedido) {
      setResult({
        kind: "error",
        message: "No recibimos el identificador del pago de Mercado Pago.",
      });
      return;
    }

    if (!getToken()) {
      setResult({
        kind: "login",
        href: "/login?next=" + encodeURIComponent(window.location.pathname + window.location.search),
      });
      return;
    }

    let isCurrent = true;
    async function sync(): Promise<void> {
      try {
        const synced = tienePago ? await apiService.syncPayment(id) : {
          estado: (await apiService.getPedido(pedido)).estado, estadoPago: "",
        };
        if (!isCurrent) return;
        if (ESTADOS_PAGADOS.includes(synced.estado)) {
          setResult({ kind: "ok", estado: synced.estado, estadoPago: synced.estadoPago });
        } else if (synced.estado === "CANCELADO") {
          setResult({ kind: "cancelado", estadoPago: synced.estadoPago });
        } else if (synced.estadoPago === "rejected") {
          setResult({ kind: "rejected" });
        } else if (synced.estadoPago === "approved") {
          setResult({ kind: "error", message: "El pago requiere revisión. Consultá el estado de tu pedido." });
        } else {
          setResult({ kind: "pending", estadoPago: synced.estadoPago });
        }
      } catch (error) {
        if (!isCurrent) return;
        setResult({
          kind: "error",
          message: errorMessage(error, "No se pudo verificar el pago."),
        });
      }
    }

    void sync();
    return () => {
      isCurrent = false;
    };
  }, []);

  return (
    <div className="ow-store ow-checkout-page">
      <section className="ow-checkout-success">
        {result.kind === "loading" && (
          <>
            <span className="ow-checkout-success-icon"><LoaderCircle className="ow-spin" size={26} /></span>
            <h1>Verificando tu pago...</h1>
            <p>Estamos consultando el estado del pago en Mercado Pago.</p>
          </>
        )}

        {result.kind === "login" && <><h1>Ingresá para ver tu pedido</h1><Link className="ow-primary-button" href={result.href}>Ingresar</Link></>}
        {result.kind === "rejected" && <><h1>Pago rechazado</h1><p>Podés reintentar el pago desde Mis pedidos.</p></>}

        {result.kind === "ok" && (
          <>
            <span className="ow-checkout-success-icon"><Check size={26} /></span>
            <h1>¡Pago aprobado!</h1>
            <p>Tu pedido quedó registrado y marcado como pagado.</p>
          </>
        )}

        {result.kind === "pending" && (
          <>
            <span className="ow-checkout-success-icon"><Clock3 size={26} /></span>
            <h1>Pago pendiente.</h1>
            <p>
              {result.estadoPago ? "El pago está en procesamiento." : "Tu pedido está pendiente de pago."} Cuando se acredite, el pedido se actualizará automáticamente.
            </p>
          </>
        )}

        {result.kind === "cancelado" && (
          <>
            <span className="ow-checkout-success-icon ow-checkout-success-icon-error"><X size={26} /></span>
            <h1>El pedido estaba cancelado.</h1>
            <p>
              Mercado Pago informó el estado <strong>{result.estadoPago}</strong>, pero el pedido
              ya no admitía pago, así que no lo marcamos como pagado. Si el dinero se debitó,
              guardá el identificador del pago y escribinos para gestionar el reembolso.
            </p>
            {paymentId && (
              <p className="ow-form-note">Identificador de pago: {paymentId}</p>
            )}
          </>
        )}

        {result.kind === "error" && (
          <>
            <span className="ow-checkout-success-icon ow-checkout-success-icon-error"><X size={26} /></span>
            <h1>No pudimos confirmar el pago.</h1>
            <p>{result.message}</p>
            {paymentId && (
              <p className="ow-form-note">Identificador de pago: {paymentId}</p>
            )}
          </>
        )}

        <div className="ow-auth-actions">
          <Link href="/mis-pedidos" className="ow-outline-button">Mis pedidos</Link>
          <Link href="/catalogo" className="ow-primary-button">
            Volver al catálogo <ArrowRight size={16} />
          </Link>
        </div>
      </section>
    </div>
  );
}

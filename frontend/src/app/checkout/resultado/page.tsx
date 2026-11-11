"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Check, Clock3, LoaderCircle, X } from "lucide-react";
import { apiService, getToken } from "@/services/api";
import type { EstadoPedido } from "@/types";

type ResultState =
  | { kind: "loading" }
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
    const status = params.get("status") ?? params.get("collection_status") ?? "";
    setPaymentId(id);

    if (!id) {
      setResult({
        kind: "error",
        message: "No recibimos el identificador del pago de Mercado Pago.",
      });
      return;
    }

    if (!getToken()) {
      setResult({
        kind: "error",
        message: "Iniciá sesión para sincronizar el estado del pago con tu pedido.",
      });
      return;
    }

    let isCurrent = true;
    async function sync(): Promise<void> {
      try {
        const synced = await apiService.syncPayment(id);
        if (!isCurrent) return;
        if (ESTADOS_PAGADOS.includes(synced.estado)) {
          setResult({ kind: "ok", estado: synced.estado, estadoPago: synced.estadoPago });
        } else if (synced.estado === "CANCELADO") {
          setResult({ kind: "cancelado", estadoPago: synced.estadoPago });
        } else {
          setResult({ kind: "pending", estadoPago: status || synced.estadoPago });
        }
      } catch (error) {
        if (!isCurrent) return;
        setResult({
          kind: "error",
          message: error instanceof Error ? error.message : "No se pudo verificar el pago.",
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
              Mercado Pago informó el estado <strong>{result.estadoPago}</strong>. Cuando se
              acredite, el pedido se actualizará automáticamente.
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
          <Link href="/catalogo" className="ow-primary-button">
            Volver al catálogo <ArrowRight size={16} />
          </Link>
        </div>
      </section>
    </div>
  );
}

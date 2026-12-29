"use client";

import { useEffect, useState } from "react";
import { formatARS } from "@/components/admin-shell";
import { errorMessage } from "@/lib/api-errors";
import { apiService } from "@/services/api";
import type { Arrepentimiento } from "@/types";

const fecha = new Intl.DateTimeFormat("es-AR", { dateStyle: "short", timeStyle: "short" });

/** Solicitudes de arrepentimiento sin resolver, arriba de los pedidos. */
export function AdminArrepentimientos() {
  const [items, setItems] = useState<Arrepentimiento[]>([]);
  const [busyId, setBusyId] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    apiService
      .getArrepentimientos()
      .then((result) => setItems(result.filter((item) => !item.resueltoAt)))
      .catch((error: unknown) => setErrorMsg(`No pudimos cargar los arrepentimientos. ${errorMessage(error)}`));
  }, []);

  async function resolve(item: Arrepentimiento): Promise<void> {
    if (!window.confirm(`¿Ya resolviste la solicitud ${item.codigo} con el cliente?`)) return;
    setBusyId(item.id);
    setErrorMsg("");
    try {
      await apiService.resolverArrepentimiento(item.id);
      setItems((current) => current.filter((other) => other.id !== item.id));
    } catch (error) {
      setErrorMsg(errorMessage(error));
    } finally {
      setBusyId("");
    }
  }

  if (!errorMsg && items.length === 0) return null;

  return (
    <section aria-label="Arrepentimientos sin resolver">
      {errorMsg && <div className="ow-notice ow-error-notice" role="alert">{errorMsg}</div>}
      {items.map((item) => (
        <div className="ow-notice ow-error-notice" key={item.id}>
          <span>
            <strong>Arrepentimiento {item.codigo}</strong> · {fecha.format(new Date(item.createdAt))} ·{" "}
            <a href={`mailto:${encodeURIComponent(item.email).replace("%40", "@")}`}>{item.email}</a>
            <br />
            {item.pedido
              ? `Pedido #${item.pedido.id.slice(0, 8)} por ${formatARS(Number(item.pedido.total))}.`
              : item.numeroPedido
                ? `Indicó el pedido "${item.numeroPedido}", que no coincide con ese correo.`
                : "No indicó el número de pedido."}
            {item.comentario && <><br />Comentario: {item.comentario}</>}
          </span>
          <button type="button" disabled={busyId === item.id} onClick={() => void resolve(item)}>
            Marcar como resuelto
          </button>
        </div>
      ))}
    </section>
  );
}

"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AdminShell, formatARS } from "@/components/admin-shell";
import { useAuth } from "@/hooks/useAuth";
import { apiService } from "@/services/api";
import { errorMessage } from "@/lib/api-errors";

export default function AdminPersonalizadorPage() {
  const { user } = useAuth();
  const [draft, setDraft] = useState("");
  const [current, setCurrent] = useState<number | null>(null);
  const [busy, setBusy] = useState(true);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (user?.rol !== "ADMINISTRADOR") return;
    let active = true;
    setBusy(true);
    setError("");
    apiService.getPreciosPersonalizador().then(data => {
      if (!active) return;
      const price = data[0] ? Number(data[0].precio) : null;
      setCurrent(price);
      setDraft(price?.toString() ?? "");
    }).catch(err => {
      if (active) setError(errorMessage(err));
    }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [user?.rol, attempt]);

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const saved = await apiService.updatePrecioPersonalizado(Number(draft));
      setCurrent(Number(saved.precio));
      setNotice("Precio actualizado.");
    } catch (err) {
      setNotice("No pudimos guardar el precio. " + errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return <AdminShell>
    <div className="ow-admin-page-heading"><div>
      <h1>Precio de la remera personalizada</h1>
      <p>La remera lisa tiene el mismo precio para todos los talles, colores y diseños.</p>
    </div></div>
    {error ? <div role="alert">{error} <button onClick={() => setAttempt(attempt + 1)}>Reintentar</button></div> :
      <form className="ow-admin-panel" onSubmit={save}>
        <p>{busy ? "Procesando..." : current === null ? "Precio pendiente de configuración" : "Precio vigente: " + formatARS(current)}</p>
        <label className="ow-price-admin-input">Precio fijo (ARS)
          <input required type="number" min="0.01" step="0.01" max="9999999.99" value={draft} onChange={event => setDraft(event.target.value)} />
        </label>
        <button className="ow-primary-button" disabled={busy || !draft || Number(draft) === current}>Guardar precio</button>
      </form>}
    {notice && <p role="status">{notice}</p>}
  </AdminShell>;
}

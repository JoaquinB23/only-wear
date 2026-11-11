"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, LoaderCircle, RefreshCw, Save, Sparkles, X } from "lucide-react";
import { AdminShell, formatARS } from "@/components/admin-shell";
import { useAuth } from "@/hooks/useAuth";
import { errorMessage } from "@/lib/api-errors";
import { apiService } from "@/services/api";
import type { PrecioPersonalizado, Talle } from "@/types";

const talles: Talle[] = ["S", "M", "L", "XL", "XXL"];

export default function AdminPersonalizadorPage() {
  const [precios, setPrecios] = useState<PrecioPersonalizado[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [savingTalle, setSavingTalle] = useState<Talle | null>(null);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const { user } = useAuth();
  const isAdmin = user?.rol === "ADMINISTRADOR";

  const reloadPrecios = useCallback(async () => {
    setIsLoading(true);
    setLoadError("");
    try {
      const data = await apiService.getPreciosPersonalizador();
      setPrecios(data);
      setDrafts(
        Object.fromEntries(
          data.map((precio) => [precio.talle, String(Number(precio.precio))]),
        ),
      );
    } catch (error) {
      setLoadError(`No se pudieron cargar los precios. ${errorMessage(error)}`);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    void reloadPrecios();
  }, [isAdmin, reloadPrecios]);

  async function savePrecio(talle: Talle): Promise<void> {
    const raw = drafts[talle];
    const precio = Number(raw);

    if (!Number.isFinite(precio) || precio <= 0) {
      setNotice("El precio debe ser un número mayor a cero.");
      return;
    }

    setSavingTalle(talle);
    setNotice("");
    try {
      const updated = await apiService.updatePrecioPersonalizado(talle, precio);
      setPrecios((current) => {
        const exists = current.some((item) => item.talle === updated.talle);
        return exists
          ? current.map((item) =>
              item.talle === updated.talle ? updated : item,
            )
          : [...current, updated];
      });
      setDrafts((current) => ({
        ...current,
        [talle]: String(Number(updated.precio)),
      }));
      setNotice(`Precio del talle ${talle} actualizado a ${formatARS(Number(updated.precio))}.`);
    } catch (error) {
      setNotice(`No se pudo guardar el precio del talle ${talle}. ${errorMessage(error)}`);
    } finally {
      setSavingTalle(null);
    }
  }

  return (
    <AdminShell>
      <div className="ow-admin-page-heading">
        <div>
          <span className="ow-eyebrow ow-eyebrow-dark">
            <Sparkles size={13} /> PERSONALIZADOR
          </span>
          <h1>Precios personalizados</h1>
          <p>El precio por talle que se cobra al confirmar un diseño personalizado.</p>
        </div>
        <button
          type="button"
          className="ow-outline-button"
          onClick={() => void reloadPrecios()}
          disabled={isLoading}
        >
          <RefreshCw size={16} /> Actualizar
        </button>
      </div>

      <div className="ow-demo-banner">
        <span className="ow-demo-banner-dot" />
        <span>
          El servidor usa esta tabla como fuente de verdad: el precio se recalcula al crear
          el diseño y otra vez al confirmar el pedido.
        </span>
      </div>

      {notice && (
        <div className="ow-notice" role="status">
          <Check size={17} />
          {notice}
          <button type="button" onClick={() => setNotice("")} aria-label="Cerrar aviso">
            <X size={16} />
          </button>
        </div>
      )}
      {loadError && (
        <div className="ow-notice ow-error-notice" role="alert">
          {loadError}
          <button type="button" onClick={() => void reloadPrecios()}>
            Reintentar
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="ow-products-loading">
          <LoaderCircle className="ow-spin" size={20} /> Cargando precios...
        </div>
      ) : (
        <div className="ow-admin-panel">
          <div className="ow-table-toolbar">
            <div>
              <strong>{precios.length} talles configurados</strong>
              <span> · se guardan en PostgreSQL</span>
            </div>
          </div>
          <div className="ow-price-admin-list">
            {talles.map((talle) => {
              const current = precios.find((item) => item.talle === talle);
              const draft = drafts[talle] ?? "";
              const changed = current ? Number(draft) !== Number(current.precio) : true;
              const isSaving = savingTalle === talle;

              return (
                <article className="ow-price-admin-row" key={talle}>
                  <div className="ow-price-admin-size">
                    <span>TALLE</span>
                    <strong>{talle}</strong>
                  </div>
                  <div className="ow-price-admin-current">
                    <span>PRECIO VIGENTE</span>
                    <strong>
                      {current ? formatARS(Number(current.precio)) : "Sin configurar"}
                    </strong>
                  </div>
                  <label className="ow-price-admin-input">
                    <span>Nuevo precio (ARS)</span>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={draft}
                      onChange={(event) =>
                        setDrafts((prev) => ({ ...prev, [talle]: event.target.value }))
                      }
                      placeholder="24900"
                    />
                  </label>
                  <button
                    type="button"
                    className="ow-primary-button"
                    disabled={isSaving || !changed}
                    onClick={() => void savePrecio(talle)}
                  >
                    {isSaving ? (
                      <LoaderCircle className="ow-spin" size={16} />
                    ) : (
                      <Save size={16} />
                    )}
                    {isSaving ? "Guardando..." : "Guardar"}
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      )}

      <p className="ow-admin-disclaimer">
        Si un talle no tiene precio configurado, el personalizador y el checkout lo rechazan
        hasta que lo definas acá.
      </p>
    </AdminShell>
  );
}

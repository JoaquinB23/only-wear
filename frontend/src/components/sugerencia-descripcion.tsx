"use client";

import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { apiService } from "@/services/api";
import { errorMessage } from "@/lib/api-errors";

interface Props {
  nombre: string;
  notas: string;
  aplicar: (texto: string) => void;
}

export function SugerenciaDescripcion({ nombre, notas, aplicar }: Props) {
  const [texto, setTexto] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  const solicitud = useRef<AbortController | null>(null);

  useEffect(() => {
    setTexto("");
    setError("");
    setCargando(false);
    return () => { solicitud.current?.abort(); };
  }, [nombre, notas]);

  async function generar() {
    solicitud.current?.abort();
    const controller = new AbortController();
    solicitud.current = controller;
    setCargando(true);
    setError("");
    setTexto("");
    try {
      const resultado = await apiService.sugerirDescripcion(nombre, notas, controller.signal);
      if (!controller.signal.aborted) setTexto(resultado.descripcion);
    } catch (err) {
      if (!controller.signal.aborted) setError(errorMessage(err));
    } finally {
      if (!controller.signal.aborted) setCargando(false);
    }
  }

  return <div>
    <button type="button" className="ow-outline-button" onClick={generar}
      disabled={!nombre.trim() || notas.length > 1200 || cargando}>
      <Sparkles size={16} /> {cargando ? "Generando sugerencia…" : "Sugerir descripción con IA"}
    </button>
    {notas.length > 1200 && <p>Para generar una sugerencia, usá hasta 1200 caracteres de notas.</p>}
    {error && <p role="alert">{error}</p>}
    {texto && <div aria-live="polite"><p>{texto}</p>
      <button type="button" className="ow-outline-button" onClick={() => { aplicar(texto); setTexto(""); }}>Usar sugerencia</button>
    </div>}
  </div>;
}

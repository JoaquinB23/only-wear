import zona from "../../../shared/zona-cobertura.json";
import type { MetodoPago, TipoEntrega } from "@/types";

// Misma fuente que backend/src/checkout/checkout.constants.ts:
// shared/zona-cobertura.json. El servidor vuelve a validar todo; esto solo
// evita un viaje innecesario y muestra el problema antes de crear el pedido.
export const ZONA_NOMBRE = zona.nombre;
export const ZONA_COBERTURA = zona.localidades.map((localidad) =>
  normalizarLocalidad(localidad),
);

export function normalizarLocalidad(texto: string): string {
  return texto
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function estaEnZona(localidad: string): boolean {
  return ZONA_COBERTURA.includes(normalizarLocalidad(localidad));
}

interface EntregaYPago {
  metodoPago: MetodoPago;
  tipoEntrega: TipoEntrega;
  localidad: string;
  direccion?: string;
}

/** Devuelve el mensaje de error o null si la combinación es válida. */
export function validarEntregaYPago({
  metodoPago,
  tipoEntrega,
  localidad,
  direccion,
}: EntregaYPago): string | null {
  if (metodoPago === "EFECTIVO") {
    if (tipoEntrega !== "ENCUENTRO_LOCAL") {
      return "El pago en efectivo solo aplica con encuentro local.";
    }
    if (!estaEnZona(localidad)) {
      return `El pago en efectivo solo está disponible dentro de la zona de ${ZONA_NOMBRE}.`;
    }
  }

  if (tipoEntrega === "ENVIO_EN_EL_DIA") {
    if (!estaEnZona(localidad)) {
      return `El envío en el día solo está disponible dentro de la zona de ${ZONA_NOMBRE}.`;
    }
    if (!direccion?.trim()) {
      return "La dirección es obligatoria para el envío en el día.";
    }
  }

  return null;
}

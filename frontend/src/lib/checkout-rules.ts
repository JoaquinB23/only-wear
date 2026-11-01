import type { MetodoPago, TipoEntrega } from "@/types";

// Espejo de backend/src/checkout/checkout.constants.ts (RN-02 y RN-03).
// El servidor vuelve a validar todo: esto solo evita un viaje innecesario
// y le muestra el problema al cliente antes de crear el pedido.
export const ZONA_COBERTURA = ["resistencia"];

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
      return "El pago en efectivo solo está disponible dentro de la zona de Resistencia.";
    }
  }

  if (tipoEntrega === "ENVIO_EN_EL_DIA") {
    if (!estaEnZona(localidad)) {
      return "El envío en el día solo está disponible dentro de la zona de Resistencia.";
    }
    if (!direccion?.trim()) {
      return "La dirección es obligatoria para el envío en el día.";
    }
  }

  return null;
}

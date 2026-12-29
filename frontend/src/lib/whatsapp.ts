/** WhatsApp del negocio: +54 9 362 490-4520. */
const WHATSAPP_NEGOCIO = "5493624904520";

function enlace(numero: string, mensaje: string): string {
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
}

export function whatsappNegocio(mensaje = "Hola, tengo una consulta sobre Only Wear."): string {
  return enlace(WHATSAPP_NEGOCIO, mensaje);
}

/**
 * Lleva un teléfono al formato de wa.me. Acepta las formas en que se escribe un
 * celular argentino (+54 9 362..., 0362 15..., 362...). Devuelve null si no se entiende.
 */
export function numeroWhatsapp(telefono: string): string | null {
  let digitos = telefono.replace(/\D/g, "").replace(/^00/, "");
  const internacional = /^\s*(\+|00)/.test(telefono);

  if (digitos.startsWith("54") && digitos.length >= 12) digitos = digitos.slice(2);
  else if (internacional) return digitos.length >= 10 ? digitos : null;

  digitos = digitos.replace(/^0/, "");
  if (digitos.length === 11 && digitos.startsWith("9")) digitos = digitos.slice(1);
  // Código de área (2 a 4 dígitos) + 15 + número local.
  if (digitos.length === 12) digitos = digitos.replace(/^(11|[23]\d{2,3}?)15(\d{6,8})$/, "$1$2");

  return digitos.length === 10 ? `549${digitos}` : null;
}

export function whatsappCliente(telefono: string, mensaje: string): string | null {
  const numero = numeroWhatsapp(telefono);
  return numero && enlace(numero, mensaje);
}

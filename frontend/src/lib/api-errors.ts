import { ApiError } from "@/services/api";

/**
 * Mensajes claros para los errores de la API. Los 401/403 se explican con
 * instrucciones concretas en lugar de mostrar el mensaje crudo del backend.
 */
export function errorMessage(
  error: unknown,
  fallback = "Ocurrió un error inesperado.",
): string {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return "Tu sesión venció o no es válida. Volvé a ingresar.";
    }
    if (error.status === 403) {
      return "No tenés permisos para esta acción. Ingresá con una cuenta de administrador.";
    }
    return error.message;
  }

  // fetch rechaza con TypeError ("Failed to fetch") cuando no hay conexión.
  if (error instanceof TypeError) {
    return "No pudimos conectarnos. Revisá tu conexión e intentá de nuevo.";
  }

  return error instanceof Error ? error.message : fallback;
}

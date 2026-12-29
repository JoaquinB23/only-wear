/**
 * Datos del negocio para los términos y la política de privacidad.
 * Los completa el dueño. Mientras falte alguno (null), esas páginas no se
 * muestran en producción; en desarrollo y en las vistas previas de Vercel sí,
 * con los faltantes marcados.
 */
export const NEGOCIO: Record<DatoNegocio, string | null> = {
  titular: null, // Nombre y apellido o razón social
  cuit: null,
  domicilio: null,
  correo: null, // Correo de contacto público
  costoEnvio: null, // Ej.: qué cuesta el envío en el día y quién lo paga
  cambios: null, // Ej.: cambios de talle, plazo y condiciones
  personalizadas: null, // Si aceptan devoluciones de remeras personalizadas sin fallas
  vigencia: null, // Fecha desde la que rigen los textos
};

export type DatoNegocio =
  | "titular" | "cuit" | "domicilio" | "correo" | "costoEnvio" | "cambios" | "personalizadas" | "vigencia";

const completos = Object.values(NEGOCIO).every((valor) => valor?.trim());

export const MOSTRAR_LEGALES =
  completos || process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_VER_BORRADORES === "1";

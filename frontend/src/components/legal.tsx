import type { ReactNode } from "react";
import { NEGOCIO, type DatoNegocio } from "@/lib/negocio";

export function Dato({ de, falta }: { de: DatoNegocio; falta: string }) {
  return NEGOCIO[de] ? <>{NEGOCIO[de]}</> : <mark>[Completar: {falta}]</mark>;
}

export function PaginaLegal({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="ow-store ow-legal">
      <h1>{titulo}</h1>
      <p>Vigente desde: <Dato de="vigencia" falta="fecha" /></p>
      {children}
    </div>
  );
}

export function Titular() {
  return (
    <p>
      Only Wear es una tienda de <Dato de="titular" falta="titular" />, CUIT <Dato de="cuit" falta="CUIT" />, con
      domicilio en <Dato de="domicilio" falta="domicilio" />. Contacto: <Dato de="correo" falta="correo" /> o
      WhatsApp +54 9 362 490-4520.
    </p>
  );
}

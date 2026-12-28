import { describe, expect, it } from "vitest";
import { validarEntregaYPago } from "@/lib/checkout-rules";

const valido = {
  metodoPago: "MERCADO_PAGO",
  tipoEntrega: "ENCUENTRO_LOCAL",
  localidad: " resistencia ",
} as const;

describe("validarEntregaYPago", () => {
  it("acepta la zona de cobertura", () => {
    expect(validarEntregaYPago(valido)).toBeNull();
  });

  it("rechaza cualquier compra fuera de la zona, también con Mercado Pago", () => {
    expect(validarEntregaYPago({ ...valido, localidad: "Córdoba" })).toMatch(/solo vendemos/);
  });

  it("exige dirección para el envío y encuentro local para el efectivo", () => {
    expect(validarEntregaYPago({ ...valido, tipoEntrega: "ENVIO_EN_EL_DIA" })).toMatch(/dirección/);
    expect(
      validarEntregaYPago({
        ...valido, metodoPago: "EFECTIVO", tipoEntrega: "ENVIO_EN_EL_DIA", direccion: "Calle 1",
      }),
    ).toMatch(/encuentro local/);
  });
});

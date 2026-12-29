import { describe, expect, it } from "vitest";
import { numeroWhatsapp, whatsappCliente, whatsappNegocio } from "@/lib/whatsapp";

describe("whatsapp", () => {
  it.each([
    "+5493624904520", "5493624904520", "+543624904520", "3624904520",
    "03624904520", "0362154904520", "362 15 490-4520", "93624904520",
  ])("entiende %s", (telefono) => {
    expect(numeroWhatsapp(telefono)).toBe("5493624904520");
  });

  it("entiende otros códigos de área y países", () => {
    expect(numeroWhatsapp("011 15 2345 6789")).toBe("5491123456789");
    expect(numeroWhatsapp("3735 15 412345")).toBe("5493735412345");
    expect(numeroWhatsapp("+595 981 123456")).toBe("595981123456");
  });

  it("no arma un enlace si falta el código de área", () => {
    expect(numeroWhatsapp("4904520")).toBeNull();
    expect(whatsappCliente("4904520", "Hola")).toBeNull();
  });

  it("codifica el mensaje", () => {
    expect(whatsappNegocio("Pedido #12 & más")).toBe(
      "https://wa.me/5493624904520?text=Pedido%20%2312%20%26%20m%C3%A1s",
    );
  });
});

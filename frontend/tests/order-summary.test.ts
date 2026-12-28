import { expect, it } from "vitest";
import { totalVentas } from "@/lib/order-summary";

it("no cuenta pedidos pendientes ni cancelados como ventas", () => {
  expect(
    totalVentas([
      { estado: "PENDIENTE", total: "1000" },
      { estado: "CANCELADO", total: "2000" },
      { estado: "PAGADO", total: "4000" },
      { estado: "ENTREGADO", total: 8000 },
    ]),
  ).toBe(12000);
});

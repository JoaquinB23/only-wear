import type { Pedido } from "@/types";

/** Suma los pedidos cobrados: excluye los pendientes y los cancelados. */
export function totalVentas(pedidos: Pick<Pedido, "estado" | "total">[]): number {
  return pedidos
    .filter(({ estado }) => estado !== "PENDIENTE" && estado !== "CANCELADO")
    .reduce((suma, { total }) => suma + Number(total), 0);
}

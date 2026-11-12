import { Prisma, TipoItem } from '@prisma/client';

export interface ItemConStock {
  tipo: TipoItem;
  talleProductoId: string | null;
  cantidad: number;
}

/**
 * Devuelve al stock las unidades de catálogo de un pedido.
 *
 * Solo toca los ítems CATALOGO: los PERSONALIZADO no descuentan stock de un
 * talle de catálogo. El llamador es responsable de ejecutarlo una sola vez
 * (por ejemplo, dentro de una transacción que cambia el estado del pedido).
 */
export async function restaurarStock(
  tx: Prisma.TransactionClient,
  items: ItemConStock[],
): Promise<void> {
  for (const item of items) {
    if (item.tipo !== TipoItem.CATALOGO || !item.talleProductoId) continue;

    // updateMany no falla si el talle se borró después del checkout.
    await tx.talleProducto.updateMany({
      where: { id: item.talleProductoId },
      data: { stock: { increment: item.cantidad } },
    });
  }
}

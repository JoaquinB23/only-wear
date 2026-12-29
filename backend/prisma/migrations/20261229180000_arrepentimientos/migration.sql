CREATE TABLE "Arrepentimiento" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "numeroPedido" TEXT,
    "comentario" TEXT,
    "pedidoId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resueltoAt" TIMESTAMP(3),

    CONSTRAINT "Arrepentimiento_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Arrepentimiento_codigo_key" ON "Arrepentimiento"("codigo");

ALTER TABLE "Arrepentimiento" ADD CONSTRAINT "Arrepentimiento_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE SET NULL ON UPDATE CASCADE;

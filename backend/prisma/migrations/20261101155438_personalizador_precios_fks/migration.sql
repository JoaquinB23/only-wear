-- CreateTable
CREATE TABLE "PrecioPersonalizado" (
    "talle" "Talle" NOT NULL,
    "precio" DECIMAL(10,2) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PrecioPersonalizado_pkey" PRIMARY KEY ("talle")
);

-- CreateIndex
CREATE INDEX "ItemPedido_talleProductoId_idx" ON "ItemPedido"("talleProductoId");

-- CreateIndex
CREATE INDEX "ItemPedido_disenioPersonalizadoId_idx" ON "ItemPedido"("disenioPersonalizadoId");

-- AddForeignKey
ALTER TABLE "ItemPedido" ADD CONSTRAINT "ItemPedido_talleProductoId_fkey" FOREIGN KEY ("talleProductoId") REFERENCES "TalleProducto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItemPedido" ADD CONSTRAINT "ItemPedido_disenioPersonalizadoId_fkey" FOREIGN KEY ("disenioPersonalizadoId") REFERENCES "DisenioPersonalizado"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Cada tipo de ítem apunta exactamente a una de las dos referencias.
ALTER TABLE "ItemPedido" ADD CONSTRAINT "ItemPedido_tipo_referencia_check" CHECK (
    ("tipo" = 'CATALOGO' AND "talleProductoId" IS NOT NULL AND "disenioPersonalizadoId" IS NULL)
    OR
    ("tipo" = 'PERSONALIZADO' AND "disenioPersonalizadoId" IS NOT NULL AND "talleProductoId" IS NULL)
);

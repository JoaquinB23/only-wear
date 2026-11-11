-- AlterTable
ALTER TABLE "Pedido" ADD COLUMN     "mpPreferenceExpiresAt" TIMESTAMP(3),
ADD COLUMN     "mpPreferenceId" TEXT,
ADD COLUMN     "revisionPago" TEXT;

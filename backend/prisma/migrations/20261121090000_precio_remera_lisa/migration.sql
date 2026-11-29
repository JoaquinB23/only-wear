CREATE TABLE "PrecioRemeraLisa" (
  "id" INTEGER PRIMARY KEY CHECK ("id" = 1),
  "precio" DECIMAL(10,2) NOT NULL CHECK ("precio" > 0),
  "updatedAt" TIMESTAMP(3) NOT NULL
);

-- Solo trasladamos una tarifa anterior si ya había un único importe vigente.
INSERT INTO "PrecioRemeraLisa" ("id", "precio", "updatedAt")
SELECT 1, MIN("precio"), CURRENT_TIMESTAMP FROM "PrecioPersonalizado"
HAVING COUNT(DISTINCT "precio") = 1 AND MIN("precio") > 0;

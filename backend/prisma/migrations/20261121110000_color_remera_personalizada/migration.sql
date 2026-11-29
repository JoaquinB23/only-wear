ALTER TABLE "DisenioPersonalizado"
  ADD COLUMN "color" TEXT,
  ADD CONSTRAINT "DisenioPersonalizado_color_check"
    CHECK ("color" IN ('Tiza', 'Gris humo', 'Negro'));

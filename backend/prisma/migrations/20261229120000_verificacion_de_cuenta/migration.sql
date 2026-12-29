ALTER TABLE "Usuario"
  ADD COLUMN "emailVerificadoAt" TIMESTAMP(3),
  ADD COLUMN "ultimoMailCuentaAt" TIMESTAMP(3),
  ADD COLUMN "sesionesDesde" TIMESTAMP(3);

-- Los administradores los crea el seed, no el registro público.
UPDATE "Usuario" SET "emailVerificadoAt" = CURRENT_TIMESTAMP WHERE "rol" = 'ADMINISTRADOR';

-- Los emails pasan a guardarse en minúsculas. Si varias cuentas solo difieren en
-- mayúsculas, se conserva la que ya está en minúsculas o, si no hay, la más nueva.
UPDATE "Usuario" u
SET "email" = lower(u."email")
FROM (
  SELECT DISTINCT ON (lower("email")) "id"
  FROM "Usuario"
  ORDER BY lower("email"), ("email" = lower("email")) DESC, "createdAt" DESC
) elegido
WHERE u."id" = elegido."id" AND u."email" <> lower(u."email");

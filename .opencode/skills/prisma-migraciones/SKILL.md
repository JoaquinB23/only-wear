---
name: prisma-migraciones
description: Usar al cambiar el schema de Prisma, crear o aplicar migraciones, o agregar FKs/CHECKs; documenta la estrategia del repo y cómo revisar datos huérfanos.
---

# Prisma y migraciones

## Archivos y estrategia
- Schema: `backend/prisma/schema.prisma`.
- Config: `backend/prisma.config.ts`.
- Migraciones versionadas: `backend/prisma/migrations/`.
- **Estrategia oficial: `npx prisma migrate deploy`.** La usan Compose y el despliegue.
- **No uses `prisma db push`.** El repo lo abandonó porque no deja historial.
- El cliente Prisma se genera con `npx prisma generate`.

## Flujo de desarrollo
Desde `backend/`:
```powershell
npx prisma migrate dev --name <nombre_en_snake_case>
npx prisma generate
```
`migrate dev` crea la carpeta con timestamp y aplica la migración en la base local. Revisá el SQL generado antes de commitearlo. Si el cambio es solo de datos, igual debe quedar una migración versionada.

Para aplicar lo ya versionado (local, CI o producción):
```powershell
npx prisma migrate deploy
npx prisma migrate status
```

Nombres usados en el repo: `init`, `pedido_direccion_pago`, `pedido_cancelado`, `mp_preferencia_revision`, `personalizador_precios_fks`. Usá sufijos descriptivos en español y snake_case.

## Antes de agregar una FK o un CHECK
No hay script automático. Primero hacé una copia/backup y consultas de solo lectura. Con el PostgreSQL de Compose:
```powershell
docker compose exec postgres psql -U onlywear -d onlywear
```

Revisá huérfanos e inconsistencias en `ItemPedido`:
```sql
-- Referencias a talles que no existen
SELECT COUNT(*) FROM "ItemPedido" i
LEFT JOIN "TalleProducto" t ON t.id = i."talleProductoId"
WHERE i."talleProductoId" IS NOT NULL AND t.id IS NULL;

-- Referencias a diseños que no existen
SELECT COUNT(*) FROM "ItemPedido" i
LEFT JOIN "DisenioPersonalizado" d ON d.id = i."disenioPersonalizadoId"
WHERE i."disenioPersonalizadoId" IS NOT NULL AND d.id IS NULL;

-- Filas que no cumplen la regla tipo → referencia
SELECT COUNT(*) FROM "ItemPedido"
WHERE ("tipo" = 'CATALOGO' AND ("talleProductoId" IS NULL OR "disenioPersonalizadoId" IS NOT NULL))
   OR ("tipo" = 'PERSONALIZADO' AND ("disenioPersonalizadoId" IS NULL OR "talleProductoId" IS NOT NULL));
```
Si hay filas, no las borres ni las corrijas sin listarlas y esperar OK. Definí con el usuario si se corrigen, se archivan o se excluyen.

## CHECK de ItemPedido
La migración `20261101155438_personalizador_precios_fks` crea:
```sql
ALTER TABLE "ItemPedido" ADD CONSTRAINT "ItemPedido_tipo_referencia_check" CHECK (
  ("tipo" = 'CATALOGO' AND "talleProductoId" IS NOT NULL AND "disenioPersonalizadoId" IS NULL)
  OR
  ("tipo" = 'PERSONALIZADO' AND "disenioPersonalizadoId" IS NOT NULL AND "talleProductoId" IS NULL)
);
```
También agrega las FKs a `TalleProducto` y `DisenioPersonalizado` con `ON DELETE RESTRICT` e índices por referencia.

## Reglas al crear una migración
- Una migración = un cambio coherente. No mezcles tablas nuevas con limpieza de datos no relacionada.
- Agregá comentarios en el SQL cuando la decisión no sea obvia.
- Si el cambio afecta el comportamiento, documentalo en `README.md` y/o `docs/presentacion/guias/PEDIDOS-Y-PAGOS.md` (el repo no tiene changelog de migraciones).
- Actualizá `schema.prisma` con los comentarios de regla de negocio que correspondan.
- Probá `migrate deploy` sobre una base limpia antes de dar la migración por buena.

## Prohibiciones
- **No `npx prisma migrate reset` sin mi OK.** Borra datos.
- No edites una migración ya aplicada en una rama compartida; creá una nueva.
- No borres la carpeta de una migración ni el volumen `postgres_data` sin listar el impacto y esperar OK.
- No subas `backend/.env` ni credenciales de base.

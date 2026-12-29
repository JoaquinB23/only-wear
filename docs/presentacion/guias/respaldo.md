# Copia de seguridad de la base

La base guarda usuarios, pedidos y catálogo. Las imágenes están en Cloudinary y no entran en esta copia.

## Hacer una copia

Necesitás Node 22 y Docker abierto.

1. En Railway, abrí el servicio PostgreSQL → **Variables** y copiá `DATABASE_PUBLIC_URL`. La dirección interna (`postgres.railway.internal`) no funciona desde tu computadora.
2. En la raíz del repo, creá el archivo `.env.respaldo` (Git lo ignora) con esta línea:

   ```text
   RESPALDO_DATABASE_URL=<la dirección que copiaste>
   ```

3. Ejecutá:

   ```bash
   node --env-file=.env.respaldo scripts/respaldo.mjs
   ```

La copia queda en `respaldos/`, que Git también ignora. Tiene datos personales de clientes: guardala en un lugar privado, fuera de la computadora, y nunca la subas al repo, que es público.

Frecuencia sugerida: una vez por semana y siempre antes de publicar una migración.

## Restaurar

El script solo acepta una base vacía, así que nunca pisa datos. La base de destino tiene que ser PostgreSQL 18 o la misma versión que Railway; la de Compose (16) no sirve.

1. Creá un servicio PostgreSQL nuevo en Railway y copiá su `DATABASE_PUBLIC_URL` en `.env.restaurar`, con el mismo nombre de variable.
2. Ejecutá:

   ```bash
   node --env-file=.env.restaurar scripts/respaldo.mjs restaurar respaldos/<archivo>.dump
   ```

3. Revisá los datos. Recién entonces apuntá `DATABASE_URL` de la API a la base nueva.

## Copias automáticas de Railway

Railway ofrece copias diarias, semanales y mensuales desde la pestaña **Backups** del servicio ([documentación](https://docs.railway.com/volumes/backups)). Según respuestas recientes de su equipo, el plan Hobby no las incluye. Si aparecen disponibles en tu plan, activalas además de la copia manual.

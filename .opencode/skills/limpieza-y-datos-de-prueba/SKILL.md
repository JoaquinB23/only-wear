---
name: limpieza-y-datos-de-prueba
description: Usar antes de crear datos de validación, cancelar pedidos de prueba o ejecutar la limpieza; define prefijos de emails, el script real y qué no se borra sin OK.
---

# Limpieza y datos de prueba

## Script real
`backend/scripts/cleanup-validation.mjs`, expuesto como `cleanup:validation` en `backend/package.json`.

Desde `backend/`:
```powershell
npm run cleanup:validation -- --dry-run
npm run cleanup:validation
```
- `--dry-run` muestra el plan y no borra nada. **Empezá siempre por acá.**
- La ejecución real muestra usuarios, pedidos, ítems, diseños y stock a reponer, y pide escribir **`BORRAR`**. Cualquier otra respuesta cancela.
- Se niega a correr con `NODE_ENV=production`.
- Corre todo en una transacción: si falla, no deja cambios a medias.

## Qué borra
Solo usuarios cuyo email termina en `@onlywear.local` y empieza con:
- `valida-`
- `escalada-`
- `fase1-`

Con sus diseños, pedidos e ítems. Antes de borrar, devuelve el stock de los ítems `CATALOGO` de pedidos **`PENDIENTE`**. Los `CANCELADO` ya lo devolvieron y los pagados o posteriores no se tocan.

## Convención de emails
- Validación general: `valida-<fase>-<fecha>@onlywear.local` (ejemplo real: `valida-fase2-20261111@onlywear.local`).
- Pruebas de escala: `escalada-<detalle>@onlywear.local`.
- Pruebas de la fase 1: `fase1-<detalle>@onlywear.local`.
- Nunca uses emails reales de personas para pruebas.
- Anotá los emails y IDs creados para poder limpiarlos después.

## Cancelar pedidos de prueba
- `POST /orders/:id/cancel` o el botón “Cancelar pedido” en `/mis-pedidos` o `/admin/pedidos`.
- Solo funciona desde `PENDIENTE`; devuelve el stock de catálogo en la misma transacción.
- `CANCELADO` es final. No intentes pasarlo a otro estado.
- Un pedido `PAGADO` o posterior no se cancela por esta vía: requiere reembolso manual, fuera del alcance v1. No lo fuerces con SQL.
- Si el pedido tenía preferencia de Mercado Pago, se intenta vencerla; si falla, queda el webhook como barrera.

## Qué nunca se borra sin listar y esperar OK
- Usuarios que no tengan los prefijos de prueba.
- Productos, talles, precios o stock del catálogo real.
- Pedidos o diseños reales.
- Migraciones, `schema.prisma`, `shared/zona-cobertura.json` o `backend/uploads`.
- La base completa, el volumen `postgres_data` o la carpeta `backend/prisma/migrations`.
- Ramas `backup-*`.

Nunca uses `TRUNCATE`, `DROP TABLE`, `prisma migrate reset`, `dropdb` ni `docker compose down -v` como “limpieza” sin listar exactamente qué se pierde y esperar confirmación.

## Estado al 11/11/2026
- Dry-run ejecutado: **5 usuarios, 12 pedidos, 13 ítems y 2 diseños**.
- La ejecución real **no se corrió**; queda a cargo del responsable de la base.
- Al 11/11/2026 quedó el usuario `valida-fase2-20261111@onlywear.local` y el pedido `79ceb42b-df0c-40b6-8e44-b161fed279dd` en `CANCELADO`.

## Cómo reportar
Mostrá el resumen del dry-run con números, decí qué se borraría y qué stock se repondría, y **detenete a esperar OK** antes de ejecutar. Después de la limpieza, reportá el resultado real y actualizá “Estado actual” en `onlywear-contexto`.

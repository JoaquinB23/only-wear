---
name: verificacion-y-reporte
description: Usar al cerrar una tarea o fase para verificar builds, tests y el flujo completo, y para reportar resultados reales en el formato que espera el usuario.
---

# Verificación y reporte

## Checklist técnico
Ejecutá desde la carpeta que corresponde y no inventes resultados.

Backend (`backend/`):
```powershell
npm run build
npm test
npm run lint
```
Frontend (`frontend/`):
```powershell
npm test
npm run lint
npm run build
```
- **Detené el dev server del frontend antes de `npm run build`.** Si no, `.next` puede quedar roto; después reiniciá el dev server.
- `npm run lint` del backend usa `oxlint`; el del frontend usa `next lint` con `next/core-web-vitals`.
- Los warnings de `<img>` son conocidos; no los presentes como errores nuevos.
- Docker opcional y seguro: `docker compose build frontend` desde la raíz.
- Rendimiento: `Set-Location backend; npm run perf:catalog -- --runs 20 --warmup 3`. La metodología de HU3 está en `docs/presentacion/guias/rendimiento.md`.

## Recorrido manual mínimo
Con PostgreSQL y la API levantadas, y el frontend en `http://localhost:3002`:
1. `npm run db:seed` en `backend/` si hace falta el admin.
2. Registrarse o iniciar sesión como cliente en `/login`.
3. Recorrer `/catalogo`, abrir una prenda, elegir talle y agregarla al carrito.
4. En `/personalizador`, subir PNG/JPEG/WebP de hasta 5 MB, mover y escalar (50 %–150 %), elegir talle y agregar el diseño. Requiere sesión para guardarlo.
5. Abrir el carrito, revisar avisos de revalidación y cantidades.
6. En `/checkout`, probar una combinación válida:
   - `EFECTIVO` + `ENCUENTRO_LOCAL` + localidad de la zona; o
   - `MERCADO_PAGO` + entrega válida (solo con credenciales; sin token el backend cancela el pedido huérfano y libera stock).
7. Confirmar el pedido y verlo en `/mis-pedidos`.
8. Con el admin, entrar a `/admin/pedidos`, avanzar estados y probar una cancelación `PENDIENTE`.
9. Verificar que la cancelación devolvió stock y que `CANCELADO` no admite más cambios.
10. Revisar consola del navegador y red: sin errores 4xx/5xx inesperados.

Si un paso no se puede probar (por ejemplo, Mercado Pago real), decilo explícitamente. No lo marques como verificado.

## Datos de prueba
- Anotá los emails, IDs de pedido, de diseño y de pago usados.
- Usá los prefijos de la skill `limpieza-y-datos-de-prueba`.
- Si creaste un pedido de prueba, cancelalo o limpialo al terminar; no dejes stock reservado.
- No borres nada sin listarlo y esperar OK.

## Formato de reporte obligatorio
Respondé con estas secciones, en este orden:
1. **Qué hice:** resumen corto y concreto.
2. **Commits:** hashes y mensajes. Si no commiteaste, decilo.
3. **Resultados reales:** tabla o bullets con números. Formato con la línea base del 11/11/2026:
   - Backend: `103/103` tests, `oxlint` OK, `nest build` OK.
   - Frontend: `25/25` tests, lint OK (solo warnings de `<img>`), build OK.
   - Manual: pedido `#79ceb42b` creado y cancelado; stock restaurado.
4. **Qué probé:** pasos y entornos (local, Docker, mocks).
5. **Qué NO probé:** Mercado Pago real, Cloudinary real, HTTPS, E2E automatizado, etc.
6. **Datos de prueba creados:** emails, IDs y estado.
7. **Riesgos o huecos:** documentos ausentes, deuda técnica, dependencias.
8. **Próximo paso:** qué proponés, y **detenete a esperar OK**.

## Reglas de honestidad
- No digas “todo funciona” si no corriste el comando.
- No inventes números de tests, tiempos ni cobertura.
- Si un comando falla, mostrá el error real y qué falta.
- No pushees ni mergees sin OK explícito.
- Al terminar una fase, actualizá “Estado actual” en `onlywear-contexto`.

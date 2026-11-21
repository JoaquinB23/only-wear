---
name: onlywear-contexto
description: Usar al iniciar cualquier sesión en el repo Only Wear para entender qué es el proyecto, su stack, estructura, cómo levantarlo y en qué fase quedó.
---

# Only Wear: contexto del proyecto

## Qué es
Aplicación web para vender remeras de catálogo y remeras personalizadas. Incluye tienda pública, personalizador 2D, carrito, checkout mixto, pedidos, pagos con Mercado Pago y panel de administración. El repositorio es un monorepo simple: `frontend/`, `backend/`, `shared/`, `docker/` y `docs/`.

## Stack real
- Frontend: Next.js 15, React 19, TypeScript, Zustand y Vitest + jsdom.
- Backend: NestJS 12, TypeScript, Prisma 7 con `@prisma/adapter-pg`, JWT/Passport, bcrypt, class-validator y Jest.
- Base de datos: PostgreSQL 16.
- Imágenes: Cloudinary si `CLOUDINARY_URL` existe; si no, fallback local en `backend/uploads` servido en `/uploads`.
- Entorno local: Docker Compose.

## Estructura
- `backend/src/`: módulos `auth`, `catalog`, `checkout`, `orders`, `payments`, `personalizador`, `disenios`, `uploads`, `prisma` y `common/decorators`.
- `backend/prisma/`: `schema.prisma`, `migrations/` y `seed.mjs`.
- `backend/scripts/`: `cleanup-validation.mjs` y `perf-catalog.mjs`.
- `frontend/src/app/`: rutas de App Router (`/`, `/catalogo`, `/catalogo/[id]`, `/personalizador`, `/checkout`, `/checkout/resultado`, `/mis-pedidos`, `/login`, `/admin`, `/admin/productos`, `/admin/pedidos`, `/admin/personalizador`).
- `frontend/src/`: `components/`, `hooks/`, `lib/`, `services/`, `store/` y `types/`.
- `shared/zona-cobertura.json`: fuente única de RN-02/RN-03. El frontend genera `frontend/src/lib/zona-cobertura.json` en `predev`/`prebuild` con `frontend/scripts/sync-shared.mjs`.
- `docs/`: documentación técnica; `docs/auditoria-estado.md` es un corte del 7/11/2026 y puede estar desactualizado.

## Cómo levantar todo
Opción Docker, desde la raíz:
```powershell
Copy-Item .env.example .env
docker compose up --build
```
Queda el frontend en http://localhost:3002, la API en http://localhost:3001 y PostgreSQL en `localhost:5433`.

Opción Node, con PostgreSQL en Docker:
```powershell
docker compose up -d postgres
Set-Location backend
npm install
npx prisma generate
npx prisma migrate deploy
npm run start:dev
```
En otra terminal:
```powershell
Set-Location frontend
npm install
npm run dev -- -p 3002
```
El backend lee `backend/.env`; Compose lee el `.env` de la raíz. No versionar ninguno de los dos.

## Variables clave
- Base y auth: `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGINS`.
- Frontend: `NEXT_PUBLIC_API_URL` (por defecto `http://localhost:3001`).
- Mercado Pago: `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `MP_PREFERENCE_TTL_MINUTES`, `FRONTEND_URL`, `API_PUBLIC_URL`.
- Imágenes: `CLOUDINARY_URL` (opcional).
- Zona: `ZONA_COBERTURA_FILE` (Compose usa `/shared/zona-cobertura.json`).
- Seed: `ADMIN_EMAIL`, `ADMIN_PASSWORD` y `ADMIN_NOMBRE`.
- `.env.example` no lista `DATABASE_URL` ni `MP_WEBHOOK_SECRET`; ambos están documentados en `README.md`.

## Usuarios y datos de prueba
- Admin de desarrollo creado por `npm run db:seed` con los valores de `ADMIN_EMAIL` y `ADMIN_PASSWORD` de `.env.example`. No copies la contraseña acá; cambiala fuera de desarrollo.
- Emails de prueba: prefijos `valida-`, `escalada-` y `fase1-` con dominio `@onlywear.local`. No asumir que existen: dependen de la base local.
- Al 11/11/2026 quedó `valida-fase2-20261111@onlywear.local` y el pedido `79ceb42b-df0c-40b6-8e44-b161fed279dd` en `CANCELADO`; se limpian con la skill `limpieza-y-datos-de-prueba`.

## Qué NO está probado
- Mercado Pago real: no hay credenciales ni sandbox validado; solo mocks.
- Cloudinary real: el fallback local funciona, pero falta probar una cuenta real.
- No hay tests end-to-end automatizados; el recorrido completo se valida manualmente.
- No hay HTTPS ni configuración de despliegue productivo.
- Las mediciones de `docs/rendimiento.md` son de desarrollo, no de producción.

## Estado actual
**21/11/2026 · codex/documentacion-entrega.** Se incorporaron plan, requerimientos, propuesta, idea inicial y diseño con MER, diccionario y diez wireframes. El índice de docs y la auditoría 4 identifican el material histórico y los pendientes hasta el 30/11. Commit de fase: docs(entrega): incorporar fuentes y actualizar auditoría final.

**21/11/2026 · main en ab8ac4d.** Auditoría documental de entrega en docs/auditoria-4.md contra docs/CONTEXTO-PROYECTO.MD. Sin commit de esta fase. Sintaxis del runner comprobada; Docker sin engine disponible. Pendientes prioritarios: reproducir instalación y compra mixta, probar MP sandbox por HTTPS, resolver diferencias de cantidad/filtro/401 y reunir documentación académica y fuentes aprobadas.

Verificación posterior en la PC nueva (21/11): npm ci completado en raíz, backend y frontend. Docker Engine 29.9.3 accesible, sin contenedores activos. Prisma Client generado, build y lint aprobados en ambos paquetes, Jest 118/118 y Vitest 25/25. El postinstall opcional prisma skills sync informó comando desconocido. El lint del frontend conserva avisos por imágenes. Pendientes tras configurar el .env: arranque de Compose, migraciones, seeds y compra de prueba. Entrega confirmada para el 30/11/2026.

Verificación de arranque del 21/11 tras incorporar el entorno local: Docker Compose construyó las imágenes, PostgreSQL quedó saludable, Prisma confirmó las cinco migraciones al día y las rutas raíz de API y tienda respondieron HTTP 200. El frontend de Compose requiere NODE_ENV=development para instalar las dependencias de next dev. Pendientes de verificación: seeds, compra mixta y pagos sandbox. Documentación incorporada en b90e360.

### Antecedente del 12/11
**Fecha:** 12/11/2026. **Rama:** `main`. **HEAD:** `ec1e844`.
- Endurecimiento de secretos de producción y seed de administrador: commit `0736d57`.
- Seed `db:seed:demo` idempotente: tres productos ficticios con imágenes locales, talles S–XXL, precios de ejemplo $12.000/$12.500/$13.000 y stock 10, salvo XXL de Remera Negra (0). No se tocó ningún producto existente. Commit `ea403fe`.
- `prisma generate` no requiere `DATABASE_URL`; `npm run build` lo ejecuta antes de compilar. `npm ci` y build se verificaron en un clon limpio sin `DATABASE_URL`. Commit `94a16ef`.
- Swagger UI disponible en `/api` fuera de producción, con autenticación Bearer. Commit `353ff81`.
- Cargas verifican firma PNG/JPEG/WebP y `POST /disenios` restringe rutas locales y el cloud name configurado. Commit `a79cb09`.
- `npm audit fix` sin `--force`: `npm audit --omit=dev` quedó en 0 vulnerabilidades; la auditoría completa mantiene 25 vulnerabilidades de desarrollo (6 low, 17 moderate, 2 high) en `deepmerge`/`glob`/`minimatch` vía Jest y `tmp`/`undici` vía `@nestjs/mau`. Commit `413319e`.
- Validación final de código: backend build/lint OK y 118/118 tests; frontend build/lint OK y 25/25 tests.
- Pendiente: ejecutar el seed DEMO contra una base local autorizada y probar Swagger con la API levantada; Docker no estaba activo, faltan requests HTTP por rol, recorrido de efectivo, pruebas dinámicas de IDOR/traversal/concurrencia y verificación de despliegue/HTTPS.
- Persisten pendientes externos de Mercado Pago y Cloudinary reales, faltan el Plan de Trabajo y el documento fuente de requerimientos, y no se pudo correr Codacy MCP porque no hay herramientas Codacy disponibles.
- Auditoría 3 (`docs/auditoria-3.md`, 12/11/2026): clon limpio en `8241601` y `.env` copiado byte a byte; el build Docker llegó a completarse con puertos aislados, pero Docker Desktop dejó de responder antes de migrar o seedear. El runner `scripts/smoke.mjs` pasó `node --check`, pero se detuvo en `GET /` con timeout: ninguna prueba HTTP, IDOR, upload, flujo de efectivo ni concurrencia se verificó. Se amplió el runner para intentar también el uso de una imagen subida por otro cliente. Sin commit; pendiente repetir cuando el engine se mantenga disponible y revisar la falta de asociación propietario-imagen.

**Regla:** al terminar cada fase, actualizá esta sección con la fecha, lo hecho, los commits y lo que queda.

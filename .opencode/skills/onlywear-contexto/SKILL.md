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
**Fecha:** 11/11/2026. **Rama:** `integracion/front-propio`. **PR #7** abierto hacia `main` (sin merge).
- Fase 1: núcleo funcional (auth, catálogo, personalizador, diseños, uploads, checkout, pedidos, pagos con mocks, admin y migraciones).
- Fase 2: completa y pusheada. Carrito persistente, escala 50 %–150 %, home/catálogo con datos reales, Docker del frontend, rendimiento HU1/HU3 y limpieza documentada. Commits `f2e8218`, `6ad9967`, `6701203`.
- Fase 3a: esta base de conocimiento (skills + `AGENTS.md`), en curso.
- Pendiente: ejecución real de la limpieza, pruebas contra MP/Cloudinary reales y la fase de pulido/entrega.

**Regla:** al terminar cada fase, actualizá esta sección con la fecha, lo hecho, los commits y lo que queda.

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
- `docs/`: documentación técnica; `docs/presentacion/antecedentes/auditoria-estado.md` es un corte del 7/11/2026 y puede estar desactualizado.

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
- Las mediciones de `docs/presentacion/guias/rendimiento.md` son de desarrollo, no de producción.

## Estado actual

**29/12/2026 · Salida al público, día 6 (legales y respaldo).** Botón de arrepentimiento público con código y gestión en el panel, borradores de términos y privacidad (ocultos en producción hasta completar `frontend/src/lib/negocio.ts`), `scripts/respaldo.mjs` para copiar y restaurar la base, y guías de respaldo y dominio. Migración `20261229180000_arrepentimientos`. Verificado con API real, navegador y restauración en PostgreSQL 18. Integrado a `main` en 05560e8; Vercel y Railway informaron éxito. Faltan los datos del dueño, la revisión legal, el dominio y una copia real. Sigue el día 7 (compra y reembolso reales, y salida).

**29/12/2026 · Salida al público, día 5 (pulido y seguridad).** Límites de intentos por ruta, dependencias actualizadas sin saltos mayores, WhatsApp del negocio en la tienda y del cliente en el panel, teléfono obligatorio, páginas 404 y de error, y metadatos para compartir. Sin migraciones. Verificado con API real, PostgreSQL temporal y navegador. Integrado a `main` en 389f0e8; Vercel y Railway informaron éxito. Falta cargar `MP_WEBHOOK_SECRET` en Railway y comprobar allí que `X-Real-IP` trae la IP del visitante. Sigue el día 6 (términos, privacidad, arrepentimiento, copia de seguridad y dominio).

**29/12/2026 · Salida al público, día 4 (cuentas).** Verificación de correo por enlace (obligatoria para comprar solo con Resend configurado), recuperación de contraseña de un solo uso que cierra las sesiones anteriores, emails en minúsculas y rol leído de la base en cada pedido autenticado. Migración `20261229120000_verificacion_de_cuenta`. Verificado con API real, PostgreSQL temporal, navegador y Resend simulado. Integrado a `main` en 389f0e8; Vercel y Railway informaron éxito. Falta el dominio y un envío real. Sigue el día 5 (límites de uso, dependencias, WhatsApp, teléfono obligatorio, página de error y metadatos).

**28/12/2026 · Salida al público, día 3 (mails).** Módulo `mail` con la API de Resend: avisa al recibir el pedido, al acreditarse el pago y en cada cambio de estado del panel; si falla, el pedido avanza igual y el panel ofrece enviarlo de nuevo (`POST /orders/:id/mail`). Migración `20261228220000_ultimo_mail_pedido`. Verificado con API real, PostgreSQL temporal y Resend y Mercado Pago simulados. Integrado a `main` en 389f0e8; Vercel y Railway informaron éxito. Falta dominio verificado, cargar `RESEND_API_KEY` y `MAIL_FROM` en Railway y un envío real. Sigue el día 4 (verificación de cuenta y recuperación de contraseña).

**28/12/2026 · Despliegue de la API recuperado.** Railway dejó de aplicar `railway.toml` en algunos builds y usaba Railpack: el `Dockerfile` de la API pasó a la raíz. Después falló con P1001: `docker/api-start.sh` aplica las migraciones con hasta 10 intentos y arranca Nest. Commits b2af381 y 61b1470 en `main`; Railway informó éxito para 61b1470. Falta elegir Dockerfile como builder y Healthcheck Path `/` en el panel, y recorrer el sitio público.

**28/12/2026 · Salida al público, día 2.** El webhook responde 200 recién al procesar y devuelve 5xx ante fallas; al arrancar y cada 15 minutos la API recupera pagos sin aviso y cancela pedidos de Mercado Pago 24 horas después de vencer el link; no se abre un segundo pago con otro en curso; el administrador puede marcar un pago como revisado. Migración nueva `20261228190000_revision_pago_resuelta`. Commits da69504 y f17cbd0 en `claude/vigilant-clarke-cmtuoz`, integrados a `main` en 834e2f6 con OK del responsable; Railway informó éxito. Backend 140/140, frontend 29/29, builds y lint aprobados. Recorrido verificado con API y PostgreSQL temporales y Mercado Pago simulado. Pendientes: Mercado Pago real, configurar `MP_WEBHOOK_SECRET` y día 3 (mails; requiere dominio y Resend).

**28/12/2026 · Salida al público, día 1.** El panel muestra tipo de entrega, dirección y pagos a revisar; las ventas excluyen cancelados; toda compra exige localidad dentro de la zona; se quitaron los textos técnicos de la interfaz. Commits 7ca5323, 48ac010, 05bb286 integrados a `main` en 3208c00: Vercel desplegó, Railway falló y se resolvió después (ver despliegue). Backend 125/125, frontend 29/29, builds y lint aprobados. Compra mixta y recorrido del día 1 verificados en Chromium contra un PostgreSQL temporal, ya eliminado. No se probó Mercado Pago real ni el despliegue. Pendiente día 2: webhook confiable y vencimiento de pedidos abandonados.

**11/12/2026 · Contacto en pedidos.** El panel de administración muestra el correo de la cuenta y permite escribirle al cliente, incluso después de avanzar o cancelar el pedido. Commit funcional fdfbbd9. Backend 122/122 y frontend 25/25, ambos builds y lint aprobados con avisos de imágenes en frontend. Pendiente de verificación manual con una aplicación de correo configurada.

- 11/12/2026 · Respaldo de estampas en PostgreSQL cuando Cloudinary no está disponible. El panel avisa si falta la imagen. Queda verificar la migración y el despliegue en producción. Compilaron API y frontend; pasaron 122 tests de backend y 25 de frontend. Se probó en Edge la carga por HTTP y el error 404 con respuestas simuladas. PostgreSQL local estaba apagado.

- 11/12/2026 · Selector de orden del catálogo por fecha o precio. Verificados los cuatro órdenes y el filtro de talle en Edge con catálogo simulado. Build, lint y 25 tests del frontend aprobados. Pendiente verificar el despliegue.

- 11/12/2026 · El panel de pedidos recrea cada remera personalizada con el mismo mockup, posición y escala del editor. Cambio en `main` bajo el título `Mostrar la estampa sobre la remera en pedidos de administración`. Build y 25 tests del frontend aprobados. Posición y escala verificadas en móvil y escritorio. Queda verificar el despliegue.

- 30/11/2026 · Teléfono de contacto opcional en checkout, guardado por pedido y visible en administración. Migración aplicada en PostgreSQL local. Builds y 147 tests aprobados; validación comprobada con número con formato, inválido y omitido. Sin commit, pendiente de publicación.

- 30/11/2026 · La API pública devolvió 11 productos sin el campo destacado. El PR #11 ya está integrado en main (2ddbb60). Pendiente desplegar esa versión de la API en Railway. El panel local informa si el backend no admite destacadas y confirma los cambios guardados. Se retiró el subrayado del logo. Sin commit.

- 30/11/2026 · El personalizador redondea las coordenadas del arrastre a dos decimales. La API explica cómo centrar la estampa ante una posición inválida. Prueba de regresión al 150 %, ambos builds aprobados y 147 tests aprobados. Cambio local sin commit, pendiente de publicación.

- 30/11/2026 · Las destacadas se eligen desde Estudio → Productos y se excluyen del carrusel de inicio. El alta permite seleccionar talles con botones. Catálogo usa la foto vintage y la navegación señala la sección activa. Migración aplicada en PostgreSQL local, ambos builds aprobados, 121 tests de backend y 25 de frontend aprobados. Recorrido en Edge con API simulada. Sin commit. Pendiente publicar y aplicar la migración en Railway.

- 29/11/2026 · Personalizador actualizado en `00e83bb`: molde frontal nuevo para tiza, gris humo y negro, muestras centradas y acción para quitar la estampa conservando talle y color. Pendiente revisión del PR hacia main.

- 29/11/2026 · Documentación organizada en docs/presentacion. El equipo confirmó tienda en Vercel y catálogo público conectado a Railway. Pendientes de exposición en el índice. Cambio documental local, sin commit.

- 29/11/2026 · Presentación. Rama `codex/documentacion-entrega`. El commit `9bdba65` reúne personalización, pagos y asistencia al catálogo. En el commit de preparación de hosting se agregaron la imagen de API y la configuración de Railway. La tienda compiló por separado. La API en Docker respondió HTTP 200 en `/` y `/catalog` contra la base local con sus siete migraciones al día. Pendiente conectar los proveedores, configurar los dominios y validar el recorrido público de `docs/presentacion/guias/despliegue.md`.
**28/11/2026 · Gemini verificado con la clave local, sin commit.** POST /catalog/admin/sugerir-descripcion autenticado respondió HTTP 201 con una descripción en español de la remera verde oliva con estampa blanca. Se probó solo la generación; no se creó ni modificó ningún producto. Pendiente configurar el secreto en el backend del despliegue.

**28/11/2026 · Sugerencias de descripción con Gemini, sin commit.** Nuevo endpoint POST /catalog/admin/sugerir-descripcion protegido por rol. En alta y edición, el administrador puede generar, aplicar y editar un borrador antes de guardar. GEMINI_API_KEY preparada en backend/.env. Build y lint de ambos paquetes aprobados, backend 121/121 y frontend 25/25. Edge comprobó la sugerencia y el error con API simulada. Sin datos de prueba persistidos. Pendiente cargar la clave, reiniciar Nest y validar una generación real.

**21/11/2026 · Ajustes visuales, sin commit.** Se retiró el logo del footer y el filtro gris de las vistas previas de inicio. Ventas registradas usa el mismo fondo grafito que las demás métricas. Verificado en Edge en la tienda local; build, tests y lint del frontend aprobados. Pendiente revisión del equipo antes de desplegar.

**21/11/2026 · Rediseño del frontend, sin commit.** Paleta carbón y verde del logo, marca en cabecera, pie, administración, carrusel e ícono. Textos de inicio y catálogo simplificados, ubicación Resistencia, Chaco. Prueba en Edge del carrito: panel opaco a altura completa en 1440×900 y 390×844, sin desborde horizontal. Build, tests y lint del frontend aprobados; advertencias por imágenes. Pendiente revisión estética del equipo antes del despliegue.

21/11/2026 · Retorno automático de Checkout Pro verificado en la PC local. El comprador informó que, tras aprobar el pago, volvió a la tienda en unos cinco segundos y vio la confirmación sin hacer clic. Mercado Pago informó approved para el pago 190955992534 de ARS 12.000. La referencia coincide con el pedido 70b2d3c6-4b08-471e-a1b7-21257bad5e75, registrado como PAGADO en PostgreSQL. Pendiente repetir la compra en el despliegue HTTPS final. Sin commit.

**21/11/2026 · Retorno de Checkout Pro, sin commit.** La preferencia usa HTTPS para los tres resultados y auto_return=approved. En desarrollo, /payments/retorno en el túnel redirige al origen de la tienda para recuperar la sesión. Playwright abrió el enlace de retorno con ID de pedido y verificó aprobado, cancelado y pendiente con sesión admin. Mercado Pago confirmó las tres URLs y la opción de regreso automático en la preferencia del pedido temporal 51d41487-bec2-4bc7-a76f-d2f4e0e0e4f7 (valida-mp-retorno-32bcd2ea@onlywear.local), luego CANCELADO. Builds, lint y suites aprobados. Falta observar la vuelta iniciada por Checkout Pro al pagar con el comprador de prueba en la misma sesión de tienda.

**21/11/2026 · Pago en procesamiento verificado, sin commit.** Cliente valida-mp-pendiente-2919d71f@onlywear.local, pedido 113e0162-46e5-4d54-99a9-e116883654c9, pago 189867246637 por ARS 12.000. Mercado Pago informó in_process / pending_contingency. PostgreSQL confirmó PENDIENTE con una Remera Vintage M reservada: stock inicial 9, actual 8. El pedido quedó abierto. Pendiente verificar el retorno del comprador desde Checkout Pro a la tienda.

**21/11/2026 · Rechazo verificado con Checkout Pro.** Pedido DEMO 713b2c1c-b644-4016-84f2-d9af933d3083, cliente valida-mp-rechazo-42d58dac@onlywear.local. Mercado Pago informó rejected (cc_rejected_other_reason) para el pago 189866273633 de $12.000. El pedido seguía PENDIENTE. Se canceló por la API y quedó CANCELADO; stock de Remera Vintage M: 9 → 8 → 9. Sin commit. Pendientes: pago pendiente y retorno del comprador a la tienda.

**21/11/2026 · Checkout Pro.** Pedido 6c4c29b4-47d0-49d3-a9f8-d0a3f95424a6: Mercado Pago informó approved, ARS 12.000, pago 190951337568; PostgreSQL ya registraba PAGADO con ese ID y sin revisión manual. Consulta de solo lectura, sin llamar a sync. Cuenta vendedora verificada previamente como test_user; el pago informa live_mode=true. Falta atribuir la actualización al webhook con el historial de entregas y validar pendiente/rechazo. Sin commit.

**21/11/2026 · Color del diseño, sin commit.** Séptima migración aplicada. Playwright verificó Negro en el pedido, Mis pedidos y administración; pedidos antiguos muestran Color sin registrar. Primera corrida con frontend desactualizado: cliente valida-mixta-d740c45e@onlywear.local, pedido #aa2d810d, diseño 6a711207-7ba5-4107-afc0-bdc11b6ccd6f, cancelación de prueba. Tras recargar Docker: cliente valida-mixta-2c642491@onlywear.local, pedido 0831e0c1-efa2-4689-ad44-4581b8fe148c, diseño e955deab-3b70-410a-a1d6-e2bedb7cf441; total $37.000, cancelado y stock 10 → 9 → 10. Builds, lint y suites de los dos paquetes aprobados. Pendiente sandbox de Mercado Pago con webhook HTTPS.

**21/11/2026 · Compra mixta con Playwright, sin commit.** Precio fijo configurado en $25.000. Pedido 82895d00-18bc-463b-a600-36fd82be61f3 del cliente valida-mixta-e5f7af3f@onlywear.local, diseño 22c3cff1-159b-4d8e-aa86-d59c3df91765. Catálogo $12.000 y personalizada $25.000, total $37.000, efectivo en Resistencia. Verificado en Mis pedidos y admin, cancelado desde la UI, stock 10 → 9 → 10. Runner frontend/scripts/compra-mixta.mjs. Pendientes: persistir el color para producción y probar Mercado Pago sandbox con webhook HTTPS y credenciales.

**21/11/2026 · Precio fijo de la remera lisa, sin commit.** Migración aditiva aplicada a la base local. Panel con un importe para todos los diseños, talles y colores; servidor actualizado en diseños y checkout. En catálogo, editar solo el precio conserva el stock por talle. Build y lint aprobados en ambos paquetes, 118 tests del backend y 25 del frontend aprobados. La tarifa local está pendiente de definición por el administrador. Falta validar una compra mixta en navegador.

**21/11/2026 · Seed local completado, sin commit.** Backend recreado con ADMIN_PASSWORD actualizado. Administrador listo; la API devolvió HTTP 200 con los cinco talles del personalizador. Pendientes: confirmar el alcance del precio individual en catálogo/personalizador y verificar la compra mixta.

**21/11/2026 · Preparación de la demo, sin commit.** Servicios locales reiniciados. El seed DEMO creó Remera Vintage, Verde y Negra; GET /catalog devolvió 200 con tres productos. El seed de administrador rechazó ADMIN_PASSWORD y GET /personalizador/precios devolvió 200 con cero talles. Pendiente configurar la contraseña local, recrear el backend y repetir el seed antes de la compra mixta.

**21/11/2026 · codex/documentacion-entrega.** Se incorporaron plan, requerimientos, propuesta, idea inicial y diseño con MER, diccionario y diez wireframes. El índice de docs y la auditoría 4 identifican el material histórico y los pendientes hasta el 30/11. Commit de fase: docs(entrega): incorporar fuentes y actualizar auditoría final.

**21/11/2026 · main en ab8ac4d.** Auditoría documental de entrega en docs/presentacion/antecedentes/auditoria-4.md contra docs/presentacion/antecedentes/CONTEXTO-PROYECTO.MD. Sin commit de esta fase. Sintaxis del runner comprobada; Docker sin engine disponible. Pendientes prioritarios: reproducir instalación y compra mixta, probar MP sandbox por HTTPS, resolver diferencias de cantidad/filtro/401 y reunir documentación académica y fuentes aprobadas.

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
- Auditoría 3 (`docs/presentacion/antecedentes/auditoria-3.md`, 12/11/2026): clon limpio en `8241601` y `.env` copiado byte a byte; el build Docker llegó a completarse con puertos aislados, pero Docker Desktop dejó de responder antes de migrar o seedear. El runner `scripts/smoke.mjs` pasó `node --check`, pero se detuvo en `GET /` con timeout: ninguna prueba HTTP, IDOR, upload, flujo de efectivo ni concurrencia se verificó. Se amplió el runner para intentar también el uso de una imagen subida por otro cliente. Sin commit; pendiente repetir cuando el engine se mantenga disponible y revisar la falta de asociación propietario-imagen.

**Regla:** al terminar cada fase, actualizá esta sección con la fecha, lo hecho, los commits y lo que queda.

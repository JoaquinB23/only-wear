# Auditoría de verificación 3 — Only Wear

**Fecha:** 12 de noviembre de 2026.  
**Base funcional:** clon limpio del commit `8241601`; el HEAD actual del repositorio es `ec1e844` (agrega la auditoría 2, sin cambios funcionales posteriores).  
**Objetivo:** repetir con HTTP las verificaciones pendientes de acceso, IDOR, uploads, flujo de efectivo y concurrencia. No se modificó código de la aplicación. Se agregó/ajustó únicamente el runner reutilizable `scripts/smoke.mjs`.

## 1. Clon limpio, Docker, migraciones y seed

Se usó un clon aislado y se copió `.env.example` a `.env`; ambos archivos tuvieron el mismo SHA-256. No se usó la base existente del workspace. Para evitar la colisión del puerto `5433` con el PostgreSQL preexistente, se configuró un override temporal fuera del repositorio con puertos aislados.

| Paso | Estado | Evidencia |
|---|---|---|
| `docker compose up --build` con puertos predeterminados | **FALLA** | El puerto `5433` ya estaba ocupado por `only-wear-app-postgres-1`; el texto completo del error inicial de bind no quedó conservado en la salida de esta auditoría. |
| `docker compose up --build` con override aislado | **OK, inicial** | El build de las imágenes terminó y Compose inició los contenedores; PostgreSQL figuró `healthy`. No se usó ni modificó la base del proyecto existente. |
| Aplicación de migraciones | **NO VERIFICADO** | `prisma migrate status` encontró pendientes `20260926193927_init`, `20261017052619_pedido_direccion_pago`, `20261101094336_pedido_cancelado`, `20261101144823_mp_preferencia_revision` y `20261101155438_personalizador_precios_fks`. El intento de `prisma migrate deploy` devolvió exactamente: `Error response from daemon: Docker Desktop is unable to start`. |
| Seed de catálogo demo (`npm run db:seed:demo`) | **NO VERIFICADO** | El intento por `docker compose exec` devolvió exactamente: `Error response from daemon: Docker Desktop is unable to start`. |
| Seed de administrador (`npm run db:seed`) | **NO VERIFICADO** | No llegó a ejecutarse porque el engine dejó de responder. Con el `.env.example` sin modificar, `ADMIN_PASSWORD` es un placeholder y no sirve como contraseña de seed; hace falta pasar un valor sintético seguro al comando, sin guardarlo en el archivo. |
| Salud HTTP (`GET /`) | **NO VERIFICADO** | El runner recibió `TimeoutError: The operation was aborted due to timeout`. Las requests a los puertos aislados `13301` y `13302` y la conexión PostgreSQL `15433` también expiraron. |

El build Docker llegó a compilar el frontend y mostró warnings de `<img>` conocidos. No hubo confirmación estable de que backend y frontend terminaran su arranque. El engine dejó de estar disponible durante la cadena de inicio (`npm ci`, `prisma generate`, migración y arranque del backend).

**No se crearon cuentas, pedidos, diseños ni productos de prueba por HTTP.** Por lo tanto no hubo que ejecutar `npm run cleanup:validation`.

## 2. Matriz real de acceso

El runner quedó preparado para probar cada ruta con los tres actores. Sin embargo, abortó en el primer `GET /`, antes de registrar usuarios o enviar cualquiera de las rutas siguientes. Los códigos de la columna “Esperado” son los previstos por los guards, payloads y configuración sin `MP_ACCESS_TOKEN`; **no son resultados observados**.

| Método y ruta | Control esperado | Esperado sin token / CLIENTE / ADMINISTRADOR | Resultado HTTP |
|---|---|---|---|
| `GET /auth/me` | JWT | 401 / 200 / 200 | **NO VERIFICADO**: no se envió |
| `GET /catalog/admin` | JWT + rol administrador | 401 / 403 / 200 | **NO VERIFICADO**: no se envió |
| `GET /catalog/admin/:id` | JWT + rol administrador | 401 / 403 / 200 | **NO VERIFICADO**: no se envió |
| `POST /catalog` | JWT + rol administrador | 401 / 403 / 201 | **NO VERIFICADO**: no se envió |
| `POST /catalog/:productId/talles` | JWT + rol administrador | 401 / 403 / 201 | **NO VERIFICADO**: no se envió |
| `PATCH /catalog/:id/visibility` | JWT + rol administrador | 401 / 403 / 200 | **NO VERIFICADO**: no se envió |
| `PATCH /catalog/:productId/talles/:sizeId` | JWT + rol administrador | 401 / 403 / 200 | **NO VERIFICADO**: no se envió |
| `PATCH /catalog/:id` | JWT + rol administrador | 401 / 403 / 200 | **NO VERIFICADO**: no se envió |
| `DELETE /catalog/:productId/talles/:sizeId` | JWT + rol administrador | 401 / 403 / 200 o 204 | **NO VERIFICADO**: no se envió |
| `DELETE /catalog/:id` | JWT + rol administrador | 401 / 403 / 200 | **NO VERIFICADO**: no se envió |
| `POST /checkout` | JWT; en la matriz se envían `items: []` | 401 / 400 / 400 | **NO VERIFICADO**: no se envió |
| `GET /orders` | JWT + rol administrador | 401 / 403 / 200 | **NO VERIFICADO**: no se envió |
| `GET /orders/mine` | JWT | 401 / 200 / 200 | **NO VERIFICADO**: no se envió |
| `GET /orders/:id` | JWT; pedido propio o administrador | 401 / 200 / 200 | **NO VERIFICADO**: no se envió |
| `PATCH /orders/:id/status` | JWT + rol administrador; estado de prueba inválido | 401 / 403 / 400 | **NO VERIFICADO**: no se envió |
| `POST /orders/:id/cancel` | JWT; dueño o administrador | 401 / 200 / 200 | **NO VERIFICADO**: no se envió |
| `POST /payments/preference` | JWT; pedido propio | 401 / 503 (sin token MP) / 404 (pedido ajeno) | **NO VERIFICADO**: no se envió |
| `GET /payments/sync` | JWT; sin token MP | 401 / 503 / 503 | **NO VERIFICADO**: no se envió |
| `POST /disenios` | JWT | 401 / 201 / 201 | **NO VERIFICADO**: no se envió |
| `GET /disenios/:id` | JWT; dueño o administrador | 401 / 200 / 200 | **NO VERIFICADO**: no se envió |
| `POST /uploads` | JWT | 401 / 201 / 201 | **NO VERIFICADO**: no se envió |
| `PATCH /personalizador/precios/:talle` | JWT + rol administrador | 401 / 403 / 200 | **NO VERIFICADO**: no se envió |

La matriz incluye respuestas de validación para payloads intencionalmente inválidos; por eso un `400` después de autenticar no se interpreta como rechazo de permisos.

## 3. Administrador, seed e IDOR

### Administrador

- En código, `npm run db:seed` toma `ADMIN_EMAIL`, `ADMIN_PASSWORD` y `ADMIN_NOMBRE` y crea/promueve el administrador; `npm run db:seed:demo` agrega productos ficticios con variantes, precios y stock de ejemplo. El seed del administrador y el demo **no se ejecutaron satisfactoriamente** en esta pasada.
- Para un clon que use solo `.env.example`, hay que reemplazar `ADMIN_PASSWORD` o pasarlo al proceso de seed con un valor de prueba no reutilizado. No dejarlo como el placeholder.
- Las páginas `/admin` verifican el rol en el cliente mediante `AdminShell`; esto no sustituye autorización de servidor. Los endpoints administrativos de API declaran `JwtAuthGuard` + `RolesGuard` en código; las respuestas HTTP por rol quedan **NO VERIFICADAS** según la matriz.

### Pedidos, diseños e imágenes

| Prueba como CLIENTE B frente a recursos de A | Esperado | Resultado |
|---|---|---|
| `GET /orders/:id` | Denegado, según implementación previa (`403`) | **NO VERIFICADO**: no se envió |
| `POST /orders/:id/cancel` | Denegado (`403`) | **NO VERIFICADO**: no se envió |
| `GET /disenios/:id` | Denegado (`403`) | **NO VERIFICADO**: no se envió |
| Usar el ID de diseño de A en `POST /checkout` de B | Denegado (`404`) | **NO VERIFICADO**: no se envió |
| `POST /payments/preference` para pedido de A | Denegado (`404`) antes de contactar MP | **NO VERIFICADO**: no se envió |
| `GET /payments/sync` para un pago de A | **NO VERIFICADO**: sin `MP_ACCESS_TOKEN` no se puede asociar el payment ID a un pedido | No se envió |
| Leer/usarse la imagen de A desde el diseño de B | La política pedida requiere denegación | **NO VERIFICADO** por HTTP; hallazgo estático: el upload local se sirve como contenido estático público y `POST /disenios` valida el formato/ruta, pero no vincula el archivo con el usuario. |

El runner ahora incluye requests para que B lea la URL de imagen de A, la use al crear su propio diseño y trate de hacer checkout con ese diseño. En el código actual cabe esperar que la referencia se acepte: los archivos no tienen propietario asociado y el diseño guarda `usuarioId` del solicitante sin verificar quién subió la imagen. Esa exposición se reporta como **riesgo estático**, no como una vulnerabilidad reproducida en HTTP.

## 4. Uploads y traversal

El código revisado en la auditoría previa valida firmas PNG/JPEG/WebP, limita la carga a 5 MiB y genera nombres UUID con extensión permitida. `GET /uploads/...` se sirve desde Express Static sin JWT ni chequeo de propiedad.

| Request planificado por `scripts/smoke.mjs` | Esperado | Resultado HTTP |
|---|---|---|
| `POST /uploads` con MIME `image/png` y contenido de texto | 400 | **NO VERIFICADO**: no se envió |
| `POST /uploads` con archivo de 5 MiB + 1 byte | 413 | **NO VERIFICADO**: no se envió |
| `GET /uploads/..%2fsrc/main.ts` | Sin lectura fuera de uploads | **NO VERIFICADO**: no se envió |
| `GET /uploads/%2e%2e/src/main.ts` | Sin lectura fuera de uploads | **NO VERIFICADO**: no se envió |
| `GET /uploads/..\\src\\main.ts` | Sin lectura fuera de uploads | **NO VERIFICADO**: no se envió |

No se puede afirmar que traversal esté bloqueado sin ejecutar esas requests en el servidor desplegado.

## 5. Flujo de efectivo y errores

El runner prepara dos clientes `valida-<timestamp>1/2@onlywear.local`, crea catálogo temporal mediante el admin, y envía el precio manipulado `0`/`0` desde CLIENTE A. El recorrido planeado es registro → login → checkout con efectivo en Resistencia → cambios del admin `PAGADO` → `EN_PRODUCCION` → `ENVIADO` → `ENTREGADO` → lectura del pedido por `GET /orders/mine`.

| Paso/caso | Evidencia esperada | Resultado |
|---|---|---|
| Registro y login de A/B | 201 y token CLIENTE | **NO VERIFICADO**: el runner se detuvo antes |
| Checkout efectivo en Resistencia | 201; total de servidor | **NO VERIFICADO** |
| Precio manipulado desde cliente | Request envía 0; el producto se crea a $1.200; total esperado $1.200 | **NO VERIFICADO** |
| Admin cambia a `PAGADO`, `EN_PRODUCCION`, `ENVIADO`, `ENTREGADO` | Cada transición 200 | **NO VERIFICADO** |
| Cliente consulta `GET /orders/mine` | 200 y pedido en `ENTREGADO` | **NO VERIFICADO** |
| Checkout sin stock | 400 | **NO VERIFICADO** |
| Checkout fuera de zona (`Buenos Aires`) | 400 | **NO VERIFICADO** |
| `PENDIENTE` → `ENVIADO` | 409 | **NO VERIFICADO** |

No hubo requests ni respuestas HTTP de estos casos.

## 6. Concurrencia

| Prueba | Criterio de aceptación | Resultado |
|---|---|---|
| 10 checkouts simultáneos para stock 1 | Exactamente 1 respuesta 201, nueve rechazos por stock y stock final 0 | **NO VERIFICADO**: no se ejecutó |
| 5 cancelaciones simultáneas del mismo pedido | Una 200, cuatro 409, pedido `CANCELADO` y stock restituido a 1 una sola vez | **NO VERIFICADO**: no se ejecutó |

## 7. Runner y reproducibilidad

`scripts/smoke.mjs` es un runner Node reutilizable; sintaxis verificada con `node --check scripts/smoke.mjs` (exit 0). Lee las credenciales del admin del entorno o de `SMOKE_ENV_FILE`, y permite cambiar la URL mediante `SMOKE_API_URL`.

Desde la raíz, con API, migraciones y ambos seeds listos:

```powershell
$env:SMOKE_API_URL = "http://127.0.0.1:3001"
$env:SMOKE_ENV_FILE = ".env"
node .\scripts\smoke.mjs
```

El runner imprime `SMOKE_RESULT_JSON`; usa los prefijos `valida-` para sus usuarios y no ejecuta limpieza automáticamente. El script de limpieza muestra primero el detalle y requiere confirmación explícita. Los productos de prueba creados por el runner no se eliminan mediante `cleanup:validation`.

## 8. Cierre

- **OK:** build Docker inicial; clon y `.env` aislados; `node --check scripts/smoke.mjs`.
- **FALLA:** intento inicial de Compose con el puerto PostgreSQL predeterminado ocupado.
- **NO VERIFICADO:** migraciones aplicadas, ambos seeds, disponibilidad HTTP, matriz de guards, IDOR dinámico, validación de uploads/traversal, recorrido de efectivo, errores y concurrencia.
- **Cambios de aplicación:** ninguno. No se creó commit.
- **Codacy:** no se encontraron herramientas Codacy MCP disponibles, así que no se pudo ejecutar `codacy_cli_analyze`. Para habilitarlo, reiniciá el MCP de la extensión y revisá Copilot → MCP en GitHub: <https://github.com/settings/copilot/features> (o la configuración de Copilot de la organización). Si persiste, contactá a soporte de Codacy.

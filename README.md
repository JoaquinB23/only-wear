# Only Wear

Only Wear es una aplicación web para personalizar remeras y administrar un catálogo de productos. El repositorio contiene un frontend, una API REST y una base de datos PostgreSQL.

> El proyecto está en desarrollo. El catálogo, la autenticación, el checkout mixto, el personalizador con diseños persistidos, la subida de imágenes, la administración de pedidos y el flujo de pagos con Mercado Pago ya están integrados. El carrito persiste entre recargas y se revalida contra la API; la home y el catálogo consumen datos reales. El pago sandbox y el retorno automático se comprobaron en desarrollo. Los pendientes del entorno público figuran en la documentación.

## Tecnologías

- **Frontend:** Next.js 15, React 19 y TypeScript.
- **Personalizador:** SVG + Pointer Events para cargar, ubicar y escalar una imagen sobre una vista previa de remera. No usa Fabric.js.
- **Estado frontend:** Zustand para el carrito, persistido en `localStorage` con versión y migración. Tests del store y de la revalidación con Vitest + jsdom.
- **Backend:** NestJS 12 y TypeScript.
- **Persistencia:** PostgreSQL 16 y Prisma 7 (`@prisma/client` con el adaptador `pg`).
- **Autenticación:** JWT, Passport y `bcrypt` para el hash de contraseñas.
- **Validación:** `class-validator` y `class-transformer`.
- **Imágenes:** Cloudinary si `CLOUDINARY_URL` está configurado; si no, fallback local en `backend/uploads` servido por `/uploads`.
- **Entorno local en contenedores:** Docker Compose.

## Funcionalidades

### Implementadas

- Registro de usuarios e inicio de sesión. Las contraseñas se almacenan hasheadas y la API devuelve un token JWT que incluye el rol.
- Roles `CLIENTE` y `ADMINISTRADOR` aplicados con `JwtAuthGuard` + `RolesGuard` en catálogo, pedidos, personalizador y cargas.
- Consulta del catálogo público y de sus variantes por talle.
- Administración del catálogo mediante operaciones para crear, editar, ocultar y consultar productos, además de administrar talles, precios y stock.
- Personalizador 2D: carga de PNG/JPEG/WebP de hasta 5 MB, posición y escala con Pointer Events, y guardado del diseño en el servidor.
- Precio fijo de la remera lisa personalizada (`PrecioRemeraLisa`). El servidor fija el precio al crear el diseño y lo vuelve a leer al confirmar el pedido; el cliente nunca envía el precio.
- Checkout autenticado que acepta ítems de catálogo y personalizados en el mismo pedido, valida stock y calcula el precio en el servidor. Aplica la regla vigente de precio fijo, RN-02 (efectivo solo en Resistencia) y RN-03 (envío en el día solo en Resistencia). La comparación de localidad ignora mayúsculas, tildes y espacios de más.
- Pedidos: el cliente ve los suyos en `GET /orders/mine`; el administrador lista todos, filtra por estado y actualiza el estado con validación de transiciones (RN-04: no se pasa a `ENVIADO` sin `PAGADO` o `EN_PRODUCCION`). El detalle incluye el producto/talle y la imagen y parámetros del diseño personalizado.
- Cancelación de pedidos `PENDIENTES` con `POST /orders/:id/cancel`: pasa el pedido a `CANCELADO` y devuelve el stock de los ítems de catálogo en una transacción.
- Pagos con Mercado Pago: preferencia de Checkout Pro con vencimiento configurable, webhook idempotente y sincronización manual del pago. Si no se puede crear la preferencia, el pedido huérfano se cancela y libera el stock.
- Panel de administración del precio fijo del personalizador.
- Carrito persistente: Zustand `persist` con `version: 1` y `migrate`, `localStorage` protegido con fallback en memoria y contador renderizado después de montar. Al cargar se revalidan existencia, stock y precio contra la API; si cambia algo se avisa y se actualiza el carrito, y si la red falla el carrito se conserva. Se vacía al confirmar el pedido, no al cerrar sesión.
- Home con datos reales de `GET /catalog`: destacados = productos visibles con stock, máximo tres, con estados de carga, error y catálogo vacío. Las imágenes remotas de Unsplash se reemplazaron por archivos locales y las del catálogo.
- Escala del personalizador limitada a 50 %–150 % en la UI, alineada con el DTO del backend y con HU4.
- Build de producción del frontend en Docker (multi-stage) con el contexto de la raíz para acceder a `shared/zona-cobertura.json`.
- Scripts de limpieza de datos de validación y de medición de rendimiento de HU1; procedimiento de HU3 documentado.

### Pendientes de integración real

- Mercado Pago sandbox verificado en desarrollo; queda registrar el recorrido público.
- La subida a Cloudinary está implementada, pero falta probarla con una cuenta real. Sin `CLOUDINARY_URL`, el fallback local funciona.
- No hay tests end-to-end automatizados del flujo completo; sí hay tests unitarios de los servicios y del carrito. El recorrido catálogo → personalizador → carrito → login → checkout → admin se validó manualmente.

## Requisitos

- Node.js 20 o superior y npm.
- Docker Desktop con Docker Compose, o una instancia local de PostgreSQL 16.

## Ejecutar en local con Docker Compose

Es la forma más sencilla de iniciar la base de datos, la API y el frontend juntos. Desde la raíz del repositorio:

```powershell
Copy-Item .env.example .env
docker compose up --build
```

La primera ejecución instala las dependencias dentro de las imágenes, genera el cliente de Prisma y aplica las migraciones versionadas con `prisma migrate deploy`. Una vez iniciados los servicios:

- Aplicación web: <http://localhost:3002>
- API: <http://localhost:3001>
- PostgreSQL desde el equipo anfitrión: `localhost:5433`

Los orígenes permitidos por CORS se configuran con `CORS_ORIGINS` (lista separada por comas). El compose usa `http://localhost:3002` y `http://127.0.0.1:3002` por defecto.

La zona de cobertura de RN-02/RN-03 se edita en un único archivo: `shared/zona-cobertura.json`. Hoy contiene solo `resistencia`; el compose lo monta en `/shared` para que lo lean backend y frontend. El frontend genera `src/lib/zona-cobertura.json` desde ese archivo en `predev` y `prebuild` porque Turbopack no resuelve imports fuera de su raíz.

El servicio `frontend` de Compose usa un Dockerfile multi-stage de producción y un contexto de build en la raíz del repositorio, para que `shared/` esté disponible durante `next build`. Para verificar solo la imagen:

```powershell
docker compose build frontend
```

Para detener los servicios, presioná `Ctrl+C` y ejecutá:

```powershell
docker compose down
```

La base de datos conserva sus datos en el volumen `postgres_data`. Para inspeccionarla con pgAdmin, iniciá también el perfil opcional `tools` con `docker compose --profile tools up --build`; estará disponible en <http://localhost:5050>. Las credenciales configuradas para ese entorno local son `admin@onlywear.local` / `admin`.

## Ejecutar los servicios sin contenedores

Se puede usar Docker Compose solo para PostgreSQL y ejecutar frontend y backend con Node.js. Los siguientes comandos están pensados para PowerShell desde la raíz del repositorio.

1. Prepará el archivo de entorno usado por Compose y levantá PostgreSQL:

   ```powershell
   Copy-Item .env.example .env
   docker compose up -d postgres
   ```

2. Creá `backend/.env` con la conexión al puerto publicado por Compose, un secreto JWT propio y el origen del frontend local:

   ```dotenv
   DATABASE_URL="postgresql://onlywear:onlywear@localhost:5433/onlywear"
   JWT_SECRET="reemplazar-por-un-secreto-largo"
   CORS_ORIGINS="http://localhost:3002"
   ```

   Si cambiaste usuario, contraseña o base de datos en `.env`, actualizá también `DATABASE_URL`. No uses el secreto de ejemplo en un entorno compartido o productivo.

3. Instalá dependencias, generá el cliente Prisma y aplicá las migraciones. En una terminal:

   ```powershell
   Set-Location backend
   npm install
   npx prisma migrate deploy
   npm run start:dev
   ```

   `npm run build` genera automáticamente el cliente Prisma antes de compilar. `npx prisma generate` también se puede ejecutar sin `DATABASE_URL`; los comandos que conectan o migran la base sí requieren esa variable.

   `prisma migrate deploy` aplica las migraciones versionadas de `backend/prisma/migrations` sin pedir confirmación. Es el comando que hay que usar también al desplegar en cualquier entorno. Para crear una migración nueva durante el desarrollo se usa `npx prisma migrate dev --name <nombre>` y después `npx prisma generate`.

4. En otra terminal, instalá las dependencias del frontend e iniciá Next.js en el puerto 3002:

   ```powershell
   Set-Location frontend
   npm install
   $env:NEXT_PUBLIC_API_URL = "http://localhost:3001"
   npm run dev -- -p 3002
   ```

   La interfaz quedará disponible en <http://localhost:3002>. `NEXT_PUBLIC_API_URL` indica la URL de la API que utilizará el cliente.

## Variables de entorno

| Variable | Uso |
| --- | --- |
| `POSTGRES_USER` | Usuario de PostgreSQL en Docker Compose. |
| `POSTGRES_PASSWORD` | Contraseña de PostgreSQL en Docker Compose. |
| `POSTGRES_DB` | Nombre de la base de datos en Docker Compose. |
| `DATABASE_URL` | URL de conexión de Prisma a PostgreSQL. Compose la configura para el contenedor del backend; para una ejecución local del backend debe definirse en `backend/.env`. |
| `JWT_SECRET` | Secreto usado para firmar y verificar tokens JWT. En producción es obligatorio, debe tener al menos 32 caracteres y no puede ser el placeholder. |
| `NEXT_PUBLIC_API_URL` | URL base de la API para el frontend. Compose usa `http://localhost:3001`. |
| `NEXT_PUBLIC_SITE_URL` | URL pública de la tienda para la vista previa al compartir. Por defecto `https://only-wear.vercel.app`. |
| `CORS_ORIGINS` | Lista de orígenes permitidos por CORS, separados por coma. Por defecto `http://localhost:3002,http://127.0.0.1:3002`. |
| `ZONA_COBERTURA_FILE` | Ruta opcional al JSON de zona de cobertura. Compose usa `/shared/zona-cobertura.json`; en local se resuelve `shared/zona-cobertura.json` desde `backend/`. |
| `MP_ACCESS_TOKEN` | Access token de Mercado Pago (sandbox o producción). Sin este valor, los endpoints de pago devuelven un error controlado (`503`). |
| `MP_PREFERENCE_TTL_MINUTES` | Minutos de validez de la preferencia de Mercado Pago. Por defecto `30`; se limita a `1440` (24 horas). |
| `MP_WEBHOOK_SECRET` | Secreto para validar la firma `x-signature` del webhook. Si falta, la validación se omite y queda pendiente. |
| `FRONTEND_URL` | URL del frontend usada en las `back_urls` de Mercado Pago. Por defecto `http://localhost:3002`. |
| `API_PUBLIC_URL` | URL pública del backend para que Mercado Pago envíe el webhook (`/payments/webhook`). Si falta, no se registra `notification_url` y queda la sincronización manual. |
| `CLOUDINARY_URL` | Credencial de Cloudinary (`cloudinary://api_key:api_secret@cloud_name`). Si falta, las imágenes se guardan en `backend/uploads`. |
| `RESEND_API_KEY` | Clave de Resend para los mails al cliente. Si falta, la venta sigue y el panel avisa que el mail no salió. Con `RESEND_API_KEY` y `MAIL_FROM` cargadas, los clientes deben confirmar su correo para comprar; `scripts/smoke.mjs` y `compra-mixta.mjs` necesitan una API sin esas variables. |
| `MAIL_FROM` | Remitente de los mails, con un dominio verificado en Resend. |
| `MAIL_REPLY_TO` | Casilla que recibe las respuestas de los clientes (opcional). |
| `ADMIN_EMAIL` | Email del administrador que crea `npm run db:seed`. |
| `ADMIN_PASSWORD` | Contraseña propia del administrador para `npm run db:seed` (mínimo 12 caracteres; no se acepta el placeholder). |
| `ADMIN_NOMBRE` | Nombre visible del administrador creado por el seed. |

El archivo `.env.example` contiene placeholders que hay que reemplazar antes de ejecutar el seed. Generá un secreto con `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"` y usá la salida como `JWT_SECRET`. En producción, el backend se niega a arrancar si el secreto falta, es el placeholder o tiene menos de 32 caracteres. No guardes credenciales reales en el repositorio.

## Crear un administrador de prueba

El seed usa `ADMIN_EMAIL`, `ADMIN_PASSWORD` y `ADMIN_NOMBRE` desde `backend/.env`. Con la base de datos levantada y las migraciones aplicadas:

```powershell
Set-Location backend
npm run db:seed
```

- Si el email no existe, crea el usuario con rol `ADMINISTRADOR` y la contraseña indicada.
- Si el email ya existe, solo lo promueve a `ADMINISTRADOR` y conserva su contraseña original.
- Configurá el precio fijo desde /admin/personalizador. Si los importes anteriores eran distintos, la migración espera a que el administrador elija uno.
- `ADMIN_PASSWORD` debe ser una contraseña propia de al menos 12 caracteres; el seed rechaza placeholders y contraseñas de ejemplo.

Después podés iniciar sesión en <http://localhost:3002/login> y entrar al panel en `/admin`. Un usuario `CLIENTE` que intente abrir `/admin` es redirigido al login con un mensaje de permisos.

### Cargar catálogo de demostración

Con PostgreSQL levantado y las migraciones aplicadas, desde `backend/`:

```powershell
npm run db:seed:demo
```

El comando agrega tres productos ficticios (`Remera Vintage`, `Remera Verde` y `Remera Negra`), con imágenes locales del frontend y talles S a XXL. Los precios de ejemplo son $12.000 para S/M, $12.500 para L y $13.000 para XL/XXL; el stock es 10 por talle, salvo XXL de Remera Negra, que queda en 0. Cada producto tiene una descripción que indica que debe reemplazarse desde el panel. Si un producto con ese nombre ya existe, no se modifica ni se duplica. Estos datos son exclusivamente DEMO y el comando se niega a correr en producción.

## API REST

La API corre por defecto en el puerto `3001`. En entornos distintos de producción, la documentación interactiva Swagger UI está disponible en <http://localhost:3001/api> e incluye autenticación Bearer. En producción no se monta.

Las rutas de cuenta, compra, pago, diseños y subida de imágenes tienen un límite de intentos (`@Limite` en `backend/src/common/limite.ts`) y responden `429` al superarlo. El contador vive en memoria: sirve para una sola instancia de la API.

### General y autenticación

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/` | Verifica la API y devuelve un saludo. |
| `POST` | `/auth/register` | Registra un usuario. Recibe `email`, `password` (mínimo 8 caracteres) y `nombre` opcional; devuelve `access_token` y `usuario` (incluido el rol). |
| `POST` | `/auth/login` | Inicia sesión con `email` y `password`; devuelve `access_token` y `usuario`. |
| `GET` | `/auth/me` | Requiere JWT. Devuelve los datos actuales del usuario autenticado, incluido su rol, y `debeVerificarEmail`. |
| `POST` | `/auth/verificar` | Confirma el correo con el `token` del mail (vence en 48 horas). |
| `POST` | `/auth/verificar/reenviar` | Requiere JWT. Reenvía el mail de verificación (uno por minuto). |
| `POST` | `/auth/recuperar` | Recibe `email` y manda el enlace de recuperación. Responde igual si la cuenta no existe. |
| `POST` | `/auth/restablecer` | Cambia la contraseña con el `token` del mail (1 hora, un solo uso) y cierra las sesiones anteriores. |

### Arrepentimiento

| Método | Ruta | Descripción |
| --- | --- | --- |
| `POST` | `/arrepentimientos` | Público. Recibe `email` y, si se quiere, `numeroPedido` y `comentario`; devuelve el `codigo` de la solicitud. |
| `GET` | `/arrepentimientos` | Solo administrador. Lista las solicitudes, primero las pendientes. |
| `POST` | `/arrepentimientos/:id/resolver` | Solo administrador. Marca la solicitud como resuelta. |

### Catálogo

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/catalog` | Lista productos visibles con sus talles, precios y stock. |
| `GET` | `/catalog/:id` | Obtiene un producto visible por UUID. |
| `GET` | `/catalog/admin` | Lista productos, incluidos los ocultos. |
| `GET` | `/catalog/admin/:id` | Obtiene un producto por UUID, incluso si está oculto. |
| `POST` | `/catalog` | Crea un producto y opcionalmente sus talles. |
| `PATCH` | `/catalog/:id` | Actualiza los datos del producto y opcionalmente sus talles. |
| `PATCH` | `/catalog/:id/visibility` | Cambia la visibilidad (`{ "visible": true }` o `false`). |
| `DELETE` | `/catalog/:id` | Oculta el producto sin borrarlo. |
| `POST` | `/catalog/:productId/talles` | Agrega un talle, precio y stock a un producto. |
| `PATCH` | `/catalog/:productId/talles/:sizeId` | Actualiza precio o stock de un talle. |
| `DELETE` | `/catalog/:productId/talles/:sizeId` | Elimina un talle, salvo que ya esté asociado a un ítem de pedido. |

Las rutas `GET /catalog/admin`, `GET /catalog/admin/:id` y todas las de escritura requieren JWT con rol `ADMINISTRADOR`. Sin token devuelven `401`; con un token de cliente, `403`.

### Personalizador, diseños y archivos

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/personalizador/precios` | Público. Devuelve el mismo importe para los cinco talles o una lista vacía hasta configurarlo. |
| `PATCH` | `/personalizador/precio` | Solo administrador. Define el precio fijo en ARS. |
| `PATCH` | `/personalizador/precios/:talle` | Compatibilidad. Actualiza el precio fijo para todos los talles. |
| `POST` | `/uploads` | Requiere JWT. Recibe `multipart/form-data` con el campo `file` (PNG, JPEG o WebP, máximo 5 MB). Devuelve `{ url, provider }`. |
| `POST` | `/disenios` | Requiere JWT. Crea un diseño con `imagenUrl`, `posicionX`, `posicionY`, `escala` y `talle`. El precio sale de `PrecioRemeraLisa`. |
| `GET` | `/disenios/:id` | Requiere JWT. Devuelve el diseño si pertenece al usuario o si quien consulta es administrador. |

Las posiciones se expresan en porcentaje (0 a 100) y la escala entre `0.5` y `1.5` (50 % a 150 %). `POST /disenios` acepta una ruta local `/uploads/<uuid>.<ext>` o una URL HTTPS del cloud name configurado en `CLOUDINARY_URL`. Las cargas verifican la firma real del archivo además del MIME declarado.

### Pedidos

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/orders` | Solo administrador. Lista todos los pedidos; acepta el filtro opcional `?estado=PENDIENTE`. |
| `GET` | `/orders/mine` | Requiere JWT. Lista los pedidos del usuario autenticado, del más reciente al más viejo. |
| `GET` | `/orders/:id` | Requiere JWT. Devuelve el pedido si pertenece al usuario o si quien consulta es administrador. |
| `PATCH` | `/orders/:id/status` | Solo administrador. Cambia el estado del pedido según las transiciones permitidas. Rechaza `CANCELADO` con `409`. |
| `POST` | `/orders/:id/mail` | Solo administrador. Envía al cliente el mail del estado actual. |
| `POST` | `/orders/:id/revision-resuelta` | Solo administrador. Marca como atendido un pago a revisar; conserva la nota. |
| `POST` | `/orders/:id/cancel` | Requiere JWT. El dueño o un administrador cancela un pedido `PENDIENTE`; devuelve el stock y responde `409` si el pedido ya no está pendiente. |

Los estados posibles son `PENDIENTE`, `PAGADO`, `EN_PRODUCCION`, `ENVIADO`, `ENTREGADO` y `CANCELADO`. El alta de pedidos se hace con `POST /checkout`.

`CANCELADO` es un estado final. Se agregó para poder liberar el stock de pedidos que no se van a pagar (cancelación manual del cliente o limpieza de un pedido huérfano cuando falla Mercado Pago). No se puede llegar a `CANCELADO` desde `PATCH /orders/:id/status`; solo con `POST /orders/:id/cancel`, que restaura el stock en la misma transacción. La migración que lo introduce es `20261101094336_pedido_cancelado`; al desplegar hay que correr `npx prisma migrate deploy`.

### Checkout y pagos

| Método | Ruta | Descripción |
| --- | --- | --- |
| `POST` | `/checkout` | Requiere JWT. Crea el pedido, valida stock y calcula el total en el servidor. Acepta ítems `CATALOGO` y `PERSONALIZADO`. |
| `POST` | `/payments/preference` | Requiere JWT. Recibe `{ "pedidoId": "uuid" }` y devuelve el link de Checkout Pro con vencimiento. |
| `POST` | `/payments/webhook` | Notificación de Mercado Pago (sin JWT). Responde `200` después de procesarla; ante una falla devuelve error para recibirla otra vez. |
| `GET` | `/payments/sync?paymentId=...` | Sincroniza el estado de un pago con el pedido. |

Un ítem `CATALOGO` debe enviar solo `talleProductoId`; un ítem `PERSONALIZADO`, solo `disenioPersonalizadoId`. El checkout vuelve a validar que el diseño pertenezca al usuario y recalcula el precio fijo desde `PrecioRemeraLisa`, sin confiar en el precio guardado en el diseño.

#### Migración del personalizador

La migración `20261101155438_personalizador_precios_fks`:

- crea la tabla `PrecioPersonalizado` (talle como PK y precio);
- agrega las relaciones y FKs de `ItemPedido` con `TalleProducto` y `DisenioPersonalizado`;
- agrega el CHECK `ItemPedido_tipo_referencia_check`, que exige exactamente una referencia según `tipo`: `CATALOGO` → `talleProductoId`; `PERSONALIZADO` → `disenioPersonalizadoId`.

Se aplica con `npx prisma migrate deploy`. El compose ya usa ese comando; no se usa `prisma db push`.

#### Flujo de Mercado Pago

1. `POST /checkout` crea el pedido `PENDIENTE` y descuenta el stock.
2. `POST /payments/preference` crea la preferencia con `expires: true` y una ventana de `MP_PREFERENCE_TTL_MINUTES` (por defecto 30 minutos). Guarda `mpPreferenceId` y `mpPreferenceExpiresAt` en el pedido.
3. Si Mercado Pago falla o falta `MP_ACCESS_TOKEN`, el pedido huérfano se pasa a `CANCELADO` en una transacción y se restaura el stock con el mismo helper que usa la cancelación manual. La API responde `503` si falta el token y `502` si Mercado Pago falla.
4. `POST /payments/webhook` procesa la notificación y recién entonces responde `200`. Si falla, devuelve un error para que Mercado Pago la reenvíe. El estado del pago se consulta siempre a Mercado Pago; no se confía en el body. Si `MP_WEBHOOK_SECRET` está configurado, valida `x-signature` y rechaza con `401` una firma inválida.
5. El pedido pasa a `PAGADO` solo si el pago está `approved`, el monto coincide con el total del servidor y el pedido sigue `PENDIENTE`. Las actualizaciones son condicionales (`updateMany`) para que sean idempotentes.
6. Si llega un pago `approved` sobre un pedido `CANCELADO`, no se cambia el estado ni se toca el stock: se guarda `mpPaymentId` y una nota en `revisionPago` para revisar y reembolsar manualmente. El webhook igual responde `200`.
7. Al cancelar un pedido con preferencia, se intenta vencer la preferencia en Mercado Pago (`Preference.update`, best-effort). Si Mercado Pago no responde, la cancelación se completa igual y el webhook queda como segunda barrera.
8. Un pago con monto distinto no marca el pedido como pagado; queda la nota en `revisionPago`.
9. Al arrancar y cada 15 minutos, la API busca en Mercado Pago los pagos de los pedidos pendientes: recupera los aprobados sin aviso y cancela los que siguen sin pago 24 horas después de vencer el link.

Los detalles de estados, errores y casos no cubiertos están en `docs/presentacion/guias/PEDIDOS-Y-PAGOS.md`.

## Decisiones de diseño

- **Personalizador 2D con SVG + Pointer Events, no Fabric.js.** La vista previa se compone con una imagen de remera y una capa SVG; la posición se guarda en porcentajes y la escala entre 0.5 y 1.5. Esto evita una dependencia pesada de canvas, mantiene el estado en React y permite que el backend guarde parámetros reproducibles. Fabric.js quedó fuera del proyecto.
- **Jest en backend y Vitest en frontend.** El backend usa Jest con mocks de Prisma y de los servicios externos. El frontend usa Vitest + jsdom para el carrito, la migración, la revalidación y los límites de escala. La validación end-to-end del flujo sigue siendo manual.
- **Faltan tests end-to-end.** No hay una suite que levante API + base + navegador y recorra catálogo → personalizador → carrito → login → checkout → pedido en admin. La validación de ese flujo es manual por ahora.
- **El servidor es la fuente de verdad del precio.** `DisenioPersonalizado.precio` es un snapshot; el checkout vuelve a leer `PrecioRemeraLisa` para cobrar el valor vigente. El cliente nunca define el precio.
- **Un solo archivo para la zona.** `shared/zona-cobertura.json` define localidades y nombre visible. Hoy solo incluye Resistencia; la decisión de sumar Barranqueras, Fontana o Puerto Vilelas es del dueño.
- **CORS por lista.** `CORS_ORIGINS` acepta varios orígenes separados por coma; el compose mantiene el frontend en `3002`.
- **Migraciones versionadas.** La estrategia oficial es `prisma migrate deploy`; `prisma db push` no se usa en Compose ni en los Dockerfiles.

## Dependencias y `npm audit`

El 12/11/2026, `npm audit --omit=dev` encontró 9 vulnerabilidades en dependencias de producción del backend. Se ejecutó `npm audit fix` sin `--force`; después, la auditoría de producción quedó en 0 vulnerabilidades.

Al 29/12/2026, `npm audit --omit=dev` no reporta vulnerabilidades en las dependencias de producción del frontend y reporta 4 altas en el backend. Las 4 llegan por la herramienta `prisma` (`effect` y `mysql2`), que solo corre las migraciones contra PostgreSQL; corregirlas exige Prisma 8, una versión mayor. Las de desarrollo llegan por Jest y `@nestjs/mau` en el backend y por `jsdom` en el frontend.

## Documentación

- `docs/presentacion/guias/PEDIDOS-Y-PAGOS.md`: estados del pedido, cancelación, flujo de Mercado Pago, errores y migraciones.
- `docs/presentacion/guias/PENDIENTES.md`: alcance no cubierto en v1, pruebas que faltan contra servicios reales y deuda técnica conocida.
- `docs/presentacion/guias/rendimiento.md`: metodología y resultados reales de HU1 y HU3.
- `docs/presentacion/antecedentes/auditoria-estado.md`: auditoría técnica del estado del proyecto.

## Comandos útiles

Los comandos del backend se ejecutan desde `backend/`; los del frontend, desde `frontend/`.

| Proyecto | Comando | Uso |
| --- | --- | --- |
| Backend | `npm run start:dev` | Inicia NestJS en modo desarrollo con recarga. |
| Backend | `npm run build` | Compila la API. |
| Backend | `npm run db:seed` | Crea o promueve el administrador. |
| Backend | `npm run db:seed:demo` | Carga productos de demostración si todavía no existen; no se puede ejecutar en producción. |
| Backend | `npm run cleanup:validation` | Borra datos de validación (`valida-*`, `escalada-*`, `fase1-*`). Acepta `-- --dry-run`; pide confirmación y se niega con `NODE_ENV=production`. |
| Backend | `npm run perf:catalog` | Mide `GET /catalog` para HU1. Acepta `-- --runs 20 --warmup 3 --json`. |
| Backend | `npm test` | Ejecuta las pruebas unitarias con Jest. |
| Backend | `npm run test:e2e` | Ejecuta el script de pruebas end-to-end (todavía sin suite completa). |
| Backend | `npm run lint` | Ejecuta `oxlint` sobre `src/` y `test/`. |
| Frontend | `npm run dev -- -p 3002` | Sincroniza la zona de cobertura e inicia Next.js en el puerto 3002. |
| Frontend | `npm run build` | Sincroniza la zona de cobertura y genera la compilación de producción. |
| Frontend | `npm run start` | Sirve la compilación de producción. |
| Frontend | `npm test` | Ejecuta los tests del frontend con Vitest. |
| Frontend | `npm run lint` | Ejecuta ESLint con `next/core-web-vitals`. |

### Prueba de compra mixta en navegador

Con la API local en 3001, la tienda en 3002, el admin del seed, la Remera Vintage DEMO con stock M y el precio fijo configurado, ejecutá desde la raíz en PowerShell:

```powershell
$env:PLAYWRIGHT_CHANNEL = "msedge"
node --env-file=.env frontend/scripts/compra-mixta.mjs
```

Usa Microsoft Edge instalado, registra un cliente de validación, arma el carrito desde la interfaz, comprueba el pedido en ambas vistas y cancela su propio pedido pendiente. Imprime los identificadores para el seguimiento. Conserva el historial de prueba en la base local.

### Descripción de productos con Gemini

En Administración → Productos, escribí el nombre y, si querés, algunas notas en Descripción. **Sugerir descripción con IA** envía esos dos campos desde la API a Gemini Flash-Lite. **Usar sugerencia** copia el borrador al formulario para editarlo. **Guardar producto** confirma el cambio.

Para la API ejecutada con Node, configurá `GEMINI_API_KEY` en `backend/.env` y reiniciá Nest. La generación es opcional y el formulario admite carga manual aunque Gemini esté fuera de servicio.

# Only Wear — Contexto y especificación completa del proyecto

## 0. Cómo usar este documento

- Está escrito para un agente de desarrollo que no conoce el proyecto. Describe el producto **terminado**: todo lo que debe existir al momento de la entrega.
- Orden de autoridad ante diferencias: (1) el cliente y el documento oficial de requerimientos (`docs/`), (2) este documento, (3) `backend/prisma/schema.prisma` y el código, que son la fuente de verdad para nombres y tipos exactos.
- Reglas de trabajo para el agente:
  - No inventes datos del cliente: nombres de productos, descripciones, precios ni stock reales. Los datos de ejemplo deben estar marcados como DEMO y ser genéricos.
  - No cambies el alcance ni agregues funcionalidad fuera de este documento sin consultar.
  - Nunca confíes en precios, totales ni roles enviados por el cliente: se calculan y verifican en el servidor.
  - Nunca guardes datos de tarjeta, secretos reales ni `.env` en el repositorio.
  - No hagas push directo a `main`, no uses `--force`, un commit por cambio lógico.
  - Si algo no se pudo verificar ejecutándolo, decilo explícitamente; no lo declares como hecho.

## 1. Contexto del proyecto

**Only Wear** es un emprendimiento real de indumentaria de Resistencia, Chaco, Argentina (titular y tutor en la empresa: Santiago Barbona). Vende remeras bajo dos modalidades:

1. **Remeras de feria:** diseños ya producidos, que hoy se venden presencialmente en ferias.
2. **Remeras a pedido (print on demand):** el cliente envía su propio diseño y se confecciona a medida. Hoy se coordina por mensajería informal (fotos y medidas por chat), con errores de comunicación.

El emprendimiento no tiene presencia digital ni canal de venta online. El proyecto es una **plataforma de e-commerce web responsive** que unifica ambas modalidades, con un **personalizador visual 2D** para que el cliente vea su diseño sobre una remera antes de comprar, carrito, pagos con Mercado Pago y efectivo con encuentro local, y un panel de administración.

Es además el **Trabajo Final Integrador (TFI)** de la Tecnicatura Universitaria en Programación, UTN Facultad Regional Resistencia. Equipo de tres integrantes (95 h por alumno, 285 h en total):

| Integrante | Módulo asignado originalmente |
|---|---|
| Santiago Pibernus | Catálogo, panel de administración y gestión de pedidos |
| Fabián Trangoni | Personalizador de remeras (mockup 2D) |
| Joaquín Bordon | Autenticación, carrito, checkout e integración de pagos |

Idioma de la interfaz y de la documentación: español (Argentina).

## 2. Alcance

### Incluido en v1
Catálogo mixto (producto de feria y a medida), cuentas de usuario, personalizador con mockup 2D (subir imagen, posicionar y escalar sobre una remera lisa), carrito, Mercado Pago, efectivo con encuentro local, envío en el día en zona de Resistencia, estados de pedido, cancelación de pedidos pendientes, panel de administración de catálogo, precios del personalizador y pedidos.

### Fuera de alcance de v1 (extensiones futuras)
- Rotación 3D de la prenda (modelo 3D con mapeo de textura vía WebGL). Decisión consciente: se priorizó un mockup 2D de alta fidelidad por relación esfuerzo/tiempo.
- Módulo de logística con correos o transportistas externos. El dueño indicó que el envío podría ampliarse a todo el país; se trata como ampliación futura.
- Rol `VENDEDOR` con permisos y pantallas propias (el valor existe en el modelo de datos por RNF-05).
- Multi-sucursal, recuperación de contraseña, verificación de email, notificaciones por email, reportes y exportación de pedidos, reembolsos automáticos, sincronización del carrito entre dispositivos.

## 3. Actores

| Actor | Descripción |
|---|---|
| Visitante | Sin sesión. Ve el catálogo, usa el personalizador y arma el carrito. |
| Cliente | Con sesión. Además compra, ve y cancela sus pedidos. |
| Administrador | Dueño del emprendimiento. Gestiona catálogo, precios del personalizador y el ciclo de vida de los pedidos. |
| Vendedor | Futuro. Permisos equivalentes o acotados al administrador. No se desarrolla en v1. |

## 4. Requerimientos funcionales

| ID | Requerimiento y criterios de aceptación |
|---|---|
| **RF-01** | Mostrar el catálogo de remeras de feria con talles, precio por talle y stock. Solo productos visibles. Un talle sin stock se muestra deshabilitado. Hay página de detalle con selector de talle (precio y stock se actualizan), cantidad y "agregar al carrito". La home y el catálogo usan datos reales de la API, con estados de carga, error y catálogo vacío. **El catálogo carga en menos de 2 s (HU1).** |
| **RF-02** | Cada diseño tiene un precio configurable de forma independiente por talle. |
| **RF-03** | El administrador da de alta, edita y oculta productos. Ocultar no borra. Gestiona los talles de cada producto (precio y stock; no se puede eliminar un talle asociado a un ítem de pedido). Alta, edición u ocultamiento en máximo 3 pasos, reflejado en el catálogo público (HU2). |
| **RF-04** | El cliente sube una imagen propia (PNG, JPEG o WebP, hasta 5 MB) y la ve superpuesta sobre una remera lisa (mockup 2D). **La superposición es visible en menos de 1 s tras la carga (HU3).** |
| **RF-05** | El cliente reposiciona (arrastre) y escala la imagen, con escala entre 50 % y 150 %. La posición y la escala se persisten al agregar el diseño al carrito (HU4). Funciona con mouse y táctil. |
| **RF-06** | El cliente elige el talle de la remera personalizada y ve el precio de ese talle, que se actualiza sin recargar la página (HU5). El precio sale de la tabla de precios del personalizador. |
| **RF-07** | El diseño se guarda en el servidor (imagen, posición, escala, talle y precio como snapshot) y se agrega al carrito como ítem de tipo `PERSONALIZADO`. |
| **RF-08** | Registro e inicio de sesión. Email único y contraseña de mínimo 8 caracteres (HU6). Contraseña con hash bcrypt, sesión con JWT. El acceso a login está visible en la navbar, la sesión se conserva entre recargas, hay cierre de sesión, el token se envía en cada request autenticada y un 401 lleva al login. |
| **RF-09** | El cliente ve el historial de sus pedidos, del más reciente al más viejo, con estado actual y detalle de ítems (incluida la imagen de los diseños personalizados) (HU7). |
| **RF-10** | Carrito con productos de catálogo y diseños personalizados (HU8). Ver sección 9. |
| **RF-11** | Pago online con Mercado Pago (Checkout Pro). El pedido pasa a `PAGADO` automáticamente al confirmarse el pago (HU9). |
| **RF-12** | Pago en efectivo con encuentro local, solo dentro de la zona de cobertura (HU10). |
| **RF-13** | Envío en el día, solo dentro de la zona de cobertura y con dirección obligatoria. |
| **RF-14** | Todo pedido transita por estados definidos, visibles para cliente y administrador. |
| **RF-15** | El administrador actualiza manualmente el estado de un pedido. No puede pasar a `ENVIADO` sin haber estado `PAGADO` o `EN_PRODUCCION` (HU11). |
| **RF-16** | Panel de administración para controlar qué productos se exhiben (visibilidad) y editar los precios del personalizador por talle. |
| **RF-17** | El administrador ve el listado completo de pedidos y lo filtra por estado, sin recargar la página (HU12). Puede ver el detalle de cada pedido, incluida la imagen y la posición/escala de los diseños, para poder producirlos. |

## 5. Requerimientos no funcionales

| ID | Requerimiento |
|---|---|
| RNF-01 | Webapp responsive, usable en móvil y escritorio. Tres estados (carga, error, vacío) en cada pantalla con datos remotos. |
| RNF-02 | Pagos por HTTPS en producción. No se almacenan ni procesan datos de tarjeta; se delegan en Mercado Pago. |
| RNF-03 | Contraseñas almacenadas con hash (bcrypt), nunca en texto plano. |
| RNF-04 | La previsualización del personalizador responde con fluidez en dispositivos de gama media (medición documentada en `docs/presentacion/guias/rendimiento.md`). |
| RNF-05 | El modelo de datos admite agregar el rol `VENDEDOR` sin rediseño estructural. |
| RNF-06 | Seguridad de API: toda ruta administrativa o de escritura exige JWT y rol en el servidor (los controles del frontend no son una barrera de seguridad); validación de entrada en todos los DTO; sin IDOR (cada cliente accede solo a sus pedidos, diseños y pagos). |
| RNF-07 | Los secretos viven solo en variables de entorno. En producción la API no arranca con un `JWT_SECRET` ausente, débil (menos de 32 caracteres) o igual al del ejemplo. |
| RNF-08 | Migraciones versionadas y reproducibles. Instalación desde un clon limpio con un solo comando de arranque documentado. |

## 6. Reglas de negocio

| ID | Regla |
|---|---|
| RN-01 | El precio de una remera personalizada varía por talle y lo define el administrador. |
| RN-02 | El efectivo solo aplica con modalidad de encuentro local dentro de la zona de Resistencia, Chaco. |
| RN-03 | El envío en el día solo está disponible para direcciones dentro de la zona de cobertura. |
| RN-04 | Un pedido no puede pasar a `ENVIADO` sin haber sido `PAGADO` o `EN_PRODUCCION`. |
| RN-05 | Los precios y el total se calculan siempre en el servidor, desde `TalleProducto.precio` y `PrecioPersonalizado`. Si un talle del personalizador no tiene precio, se rechaza el pedido. |
| RN-06 | El stock de catálogo se descuenta al crear el pedido, con descuento condicional (`stock >= cantidad`) dentro de una transacción. Los ítems personalizados no descuentan stock de catálogo. |
| RN-07 | Un pedido solo se puede cancelar desde `PENDIENTE`. La cancelación devuelve el stock una única vez, incluso con cancelaciones concurrentes. |
| RN-08 | La zona de cobertura vive en un único archivo compartido por backend y frontend (`shared/zona-cobertura.json`). La comparación de localidades ignora tildes y mayúsculas. Hoy incluye solo Resistencia. |
| RN-09 | `ItemPedido.precioUnitario` y `DisenioPersonalizado.precio` son snapshots: un cambio posterior de precios no altera pedidos ya creados. |

## 7. Stack técnico y arquitectura

| Capa | Tecnología |
|---|---|
| Backend | Node.js 20+ y NestJS (TypeScript, CommonJS). API REST, JWT con Passport, `bcrypt`, `class-validator` y `class-transformer`. |
| Base de datos | PostgreSQL 16 con Prisma 7 (`@prisma/client` + adaptador `@prisma/adapter-pg`, configuración en `backend/prisma.config.ts`). |
| Frontend | Next.js (App Router, React, TypeScript) con Tailwind CSS. Estado del carrito con Zustand. |
| Personalizador 2D | Vista previa SVG sobre una remera lisa con Pointer Events para arrastre y escala. El plan original mencionaba Fabric.js; cualquiera de las dos implementaciones es aceptable. |
| Imágenes | Cloudinary si `CLOUDINARY_URL` está definida; si falta o falla, almacenamiento local en `backend/uploads` servido por `/uploads`. |
| Pagos | Mercado Pago Checkout Pro con la API de Preferences (SDK `mercadopago` v2). |
| Documentación de API | Swagger en `/api`, con `addBearerAuth`, solo cuando `NODE_ENV` no es `production`. |
| Contenedores | Docker Compose (PostgreSQL, backend, frontend). |
| Pruebas | Jest (backend), Vitest (frontend), guía de pruebas manuales, e2e automatizado con Playwright (deseable). |
| Gestión | GitHub (repo, ramas, PR, Issues, SemVer), Jira (tablero Kanban). |

```
Cliente / Administrador (navegador)
        │ HTTPS
   Frontend Next.js ──────────────► Cloudinary (imágenes)
        │ REST/JSON + JWT
   Backend NestJS ───► PostgreSQL (Prisma)
        │      ▲
        ▼      │ webhook
   Mercado Pago Checkout Pro
```

### Estructura esperada del repositorio

```
only-wear/
├── backend/
│   ├── src/ (auth, catalog, orders, checkout, payments, disenios, uploads,
│   │         personalizador, prisma, common)
│   ├── prisma/ (schema.prisma, migrations/, seed.mjs, seed de demo)
│   ├── scripts/ (perf-catalog.mjs, cleanup-validation.mjs)
│   └── prisma.config.ts
├── frontend/ (src/app, src/components, src/store, src/lib)
├── shared/zona-cobertura.json
├── docs/
├── scripts/smoke.mjs
├── docker/ + docker-compose.yml
├── .env.example
├── AGENTS.md
└── README.md
```

## 8. Modelo de datos

Fuente de verdad de nombres y tipos: `schema.prisma`. IDs UUID. Importes `Decimal(10,2)` en ARS. Fechas `createdAt` (y `updatedAt` en `Pedido`).

**Enumeraciones:** `Rol` (CLIENTE, ADMINISTRADOR, VENDEDOR), `Talle` (S, M, L, XL, XXL), `EstadoPedido` (PENDIENTE, PAGADO, EN_PRODUCCION, ENVIADO, ENTREGADO, CANCELADO), `MetodoPago` (MERCADO_PAGO, EFECTIVO), `TipoEntrega` (ENCUENTRO_LOCAL, ENVIO_EN_EL_DIA), `TipoItem` (CATALOGO, PERSONALIZADO).

| Entidad | Campos principales |
|---|---|
| Usuario | id, email (único), password (hash), nombre?, rol (default CLIENTE) |
| Producto | id, nombre, descripcion?, imagenUrl?, visible (default true) |
| TalleProducto | id, productoId (FK), talle, precio, stock. Único por (productoId, talle). |
| PrecioPersonalizado | talle (único), precio. Editable por el administrador. |
| DisenioPersonalizado | id, usuarioId (FK), imagenUrl, posicionX, posicionY, escala (50–150 %), talle, precio (snapshot) |
| Pedido | id, usuarioId (FK), estado (default PENDIENTE), metodoPago, tipoEntrega, direccionEntrega?, total, mpPaymentId?, mpPreferenceId?, mpPreferenceExpiresAt?, revisionPago? |
| ItemPedido | id, pedidoId (FK), tipo, talleProductoId? (FK), disenioPersonalizadoId? (FK), cantidad, precioUnitario (snapshot) |

Relaciones: Usuario 1–N DisenioPersonalizado y Pedido; Producto 1–N TalleProducto; Pedido 1–N ItemPedido; ItemPedido referencia **exactamente uno** de TalleProducto (tipo CATALOGO) o DisenioPersonalizado (tipo PERSONALIZADO). Esa exclusividad se garantiza con FKs formales y una restricción CHECK en la base.

## 9. Flujos y reglas funcionales

### Estados del pedido

| Estado | Significado |
|---|---|
| PENDIENTE | Creado, con stock reservado y sin pagar. |
| PAGADO | Pago confirmado con el monto correcto (o confirmado por el administrador en efectivo). |
| EN_PRODUCCION | En confección. |
| ENVIADO | Despachado o entregado en el día. |
| ENTREGADO | Final. |
| CANCELADO | Final. Stock devuelto. |

Transiciones permitidas: `PENDIENTE → PAGADO`; `PAGADO → EN_PRODUCCION | ENVIADO`; `EN_PRODUCCION → ENVIADO`; `ENVIADO → ENTREGADO`. `CANCELADO` se alcanza solo con `POST /orders/:id/cancel` desde `PENDIENTE`; `PATCH /orders/:id/status` lo rechaza con 409. Toda otra transición se rechaza. Los cambios de estado usan `updateMany` condicionado al estado esperado para evitar condiciones de carrera.

### Carrito (frontend)

- Zustand persistido en `localStorage` con `version` y `migrate`. Si el almacenamiento está bloqueado, cae a memoria (`try/catch`). El contador se renderiza después de montar para evitar errores de hidratación.
- Ítem: `{ tipo: 'CATALOGO' | 'PERSONALIZADO', talleProductoId?, disenioPersonalizadoId?, cantidad, nombre, precio, imagen }`.
- Al cargar, revalida contra la API que cada ítem exista, tenga stock y mantenga su precio. Si algo cambió, avisa y actualiza el carrito. Si falla la red, lo conserva.
- Se vacía al confirmar el pedido, no al cerrar sesión. El backend no tiene módulo de carrito: el carrito se materializa en `POST /checkout`.

### Compra

1. Catálogo → detalle → agregar al carrito, o personalizador → subir imagen → ajustar → elegir talle → guardar diseño → agregar al carrito.
2. Login o registro si no hay sesión.
3. Checkout: dirección, localidad, modalidad de entrega y método de pago. Efectivo y envío en el día solo se ofrecen si la localidad está en la zona, y el backend lo vuelve a validar.
4. `POST /checkout` valida todo, recalcula precios, reserva stock y crea el pedido en `PENDIENTE`, dentro de una transacción (todo o nada).
5. **Efectivo:** el pedido queda registrado; el administrador lo avanza manualmente.
6. **Mercado Pago:** `POST /payments/preference` devuelve el link de Checkout Pro; el cliente paga y vuelve a `/checkout/resultado`, que consulta `GET /payments/sync`. El webhook confirma el pago en segundo plano.
7. El cliente sigue el pedido en "Mis pedidos". El administrador lo gestiona en su panel.

### Mercado Pago

- Preferencia: `external_reference = pedido.id`, ítems con el precio guardado en el pedido, `back_urls` hacia `${FRONTEND_URL}/checkout/resultado`, `notification_url = ${API_PUBLIC_URL}/payments/webhook` si hay URL pública, `expires: true` con vencimiento `MP_PREFERENCE_TTL_MINUTES` (30 por defecto, máximo 1440). Si el pedido ya tenía preferencia, se vence antes de crear la nueva. Solo para pedidos propios, con método MERCADO_PAGO y estado PENDIENTE.
- Si falla la creación de la preferencia, el pedido huérfano se cancela de forma compensatoria y el stock se libera (503 si falta `MP_ACCESS_TOKEN`; 502 si Mercado Pago falla).
- Webhook: público, responde 200 de inmediato, valida `x-signature` (HMAC SHA256 sobre `id:{data.id};request-id:{x-request-id};ts:{ts};`) cuando `MP_WEBHOOK_SECRET` está definido, y siempre consulta el pago a Mercado Pago sin confiar en el contenido de la notificación. Acepta el formato de body y el de query string.

| Situación | Resultado |
|---|---|
| Pago aprobado, monto correcto, pedido PENDIENTE | Pasa a PAGADO y guarda `mpPaymentId`. |
| Aprobado con monto distinto | No cambia estado; guarda `revisionPago` para revisión manual. |
| Aprobado sobre pedido CANCELADO | No cambia estado ni stock; `revisionPago` para reembolso manual. |
| Aprobado sobre pedido ya pagado (otro pago) | No retrocede; deja nota de posible duplicado. |
| Misma notificación repetida | No-op (idempotente). |
| Rechazado o pendiente | No cambia el estado. |

## 10. API REST

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/` | Público | Verificación de salud. |
| POST | `/auth/register` | Público | Crea cliente; devuelve `access_token`. |
| POST | `/auth/login` | Público | Devuelve `access_token`. |
| GET | `/auth/me` | JWT | Usuario del token. |
| GET | `/catalog`, `/catalog/:id` | Público | Productos visibles con talles, precios y stock. |
| GET | `/catalog/admin`, `/catalog/admin/:id` | Admin | Incluye productos ocultos. |
| POST | `/catalog` | Admin | Crea producto y, opcionalmente, talles. |
| PATCH | `/catalog/:id` | Admin | Edita producto y talles. |
| PATCH | `/catalog/:id/visibility` | Admin | `{ "visible": boolean }`. |
| DELETE | `/catalog/:id` | Admin | Oculta el producto (no lo borra). |
| POST | `/catalog/:productId/talles` | Admin | Agrega talle, precio y stock. |
| PATCH / DELETE | `/catalog/:productId/talles/:sizeId` | Admin | Edita o elimina un talle (no si tiene ítems asociados). |
| GET | `/personalizador/precios` | Público | Precios del personalizador por talle. |
| PATCH | `/personalizador/precios/:talle` | Admin | Edita el precio de un talle. |
| POST | `/uploads` | JWT | Sube imagen (multipart). Valida tipo declarado y firma real (PNG, JPEG, WebP) y máximo 5 MB. Nombre UUID. Devuelve la URL. |
| GET | `/uploads/:filename` | Público | Archivos locales (estático, sin traversal). |
| POST | `/disenios` | JWT | Crea diseño; `imagenUrl` solo `/uploads/<uuid>.<ext>` o del dominio de Cloudinary configurado. El precio lo calcula el servidor. |
| GET | `/disenios/:id` | Dueño o admin | Consulta un diseño. |
| POST | `/checkout` | JWT | `{ items: [{ tipo, talleProductoId \| disenioPersonalizadoId, cantidad }], metodoPago, tipoEntrega, localidad, direccion? }`. Crea el pedido. |
| GET | `/orders` | Admin | Todos los pedidos; filtro `?estado=`. |
| GET | `/orders/mine` | JWT | Pedidos del usuario autenticado, más recientes primero. |
| GET | `/orders/:id` | Dueño o admin | Detalle de un pedido. |
| PATCH | `/orders/:id/status` | Admin | Cambia estado con las transiciones válidas. |
| POST | `/orders/:id/cancel` | Dueño o admin | Cancela un pedido PENDIENTE y devuelve stock. |
| POST | `/payments/preference` | JWT | `{ pedidoId }` → `{ pedidoId, preferenceId, initPoint, sandboxInitPoint }`. |
| POST | `/payments/webhook` | Público (firma) | Notificación de Mercado Pago. |
| GET | `/payments/sync?paymentId=` | JWT | Confirma un pago consultándolo a Mercado Pago (solo pedidos propios). |
| GET | `/api` | Público (no producción) | Swagger UI. |

Códigos de error: 400 validación o regla de negocio, 401 sin token, 403 sin permiso, 404 recurso inexistente o ajeno, 409 conflicto de estado, 413 archivo demasiado grande, 502 falla de Mercado Pago, 503 Mercado Pago no configurado.

## 11. Frontend

**Rutas públicas:** `/` (home con productos reales visibles y con stock), `/catalogo`, `/catalogo/[id]`, `/personalizador`, `/login` (login y registro), carrito (panel o página accesible desde la navbar).

**Rutas de cliente:** `/checkout`, `/checkout/resultado`, `/mis-pedidos`.

**Rutas de administrador:** `/admin` (panel), `/admin/productos`, `/admin/pedidos` y la pantalla de precios del personalizador. Un `AdminShell` redirige por rol, pero la seguridad real está en la API.

- **Navbar:** Catálogo, Personalizar, Carrito (con contador), Ingresar o Mis pedidos / Cerrar sesión, y acceso al panel si el rol es administrador.
- **Personalizador:** subida con validación de tipo y tamaño, vista previa sobre remera lisa, arrastre y escala (50–150 %), selector de talle con precio del servidor, botón agregar al carrito (sube la imagen, crea el diseño y agrega el ítem). Responsive, con soporte táctil.
- **Checkout:** el formulario muestra solo las opciones válidas según la localidad; resumen del pedido; el botón cambia según el método de pago; con Mercado Pago redirige a `initPoint`.
- **Resultado:** lee los parámetros de retorno de Mercado Pago, llama a `/payments/sync` y muestra el estado del pedido.
- **Mis pedidos:** lista con estado (indicador de avance PAGADO → EN_PRODUCCION → ENVIADO → ENTREGADO, y los estados PENDIENTE y CANCELADO), ítems con imagen de los diseños, y acciones de cancelar (si PENDIENTE) y reintentar el pago.
- **Admin productos:** alta, edición, visibilidad, talles con precio y stock. **Admin pedidos:** listado con filtro por estado contra la API, cambio de estado (solo transiciones válidas, con mensaje claro ante un rechazo) y detalle con los diseños. **Admin precios:** edición por talle.
- Cliente de API centralizado que agrega `Authorization: Bearer` y maneja el 401. Estados de carga, error y vacío en cada pantalla. Sin datos hardcodeados ni almacenamiento de demostración.

## 12. Seguridad y calidad

- JWT con expiración, `JwtAuthGuard` y `RolesGuard` en el servidor; chequeo de propiedad en pedidos, diseños y pagos.
- `ValidationPipe` global (con `whitelist` recomendado) para todos los DTO.
- CORS acotado al origen de `FRONTEND_URL`.
- Uploads: tipo y firma verificados, límite de 5 MB, nombres UUID, sin path traversal. Limitación conocida de v1: los archivos locales se sirven públicamente sin vínculo a su dueño.
- `.env.example` con placeholders no utilizables; el seed se niega a correr con una contraseña de ejemplo o de menos de 12 caracteres.
- Deseables: `helmet`, rate limiting en login y registro, auditoría de dependencias de producción (`npm audit --omit=dev`) sin vulnerabilidades.

## 13. Variables de entorno

| Variable | Uso |
|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Credenciales de PostgreSQL (Compose). |
| `DATABASE_URL` | Conexión de Prisma (puerto 5433 si se usa el Postgres del Compose desde el host). |
| `JWT_SECRET` | Firma de tokens. Obligatorio y fuerte en producción. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NOMBRE` | Usuario administrador que crea el seed. |
| `MP_ACCESS_TOKEN` | Token de Mercado Pago. Sin él, los pagos responden 503. |
| `MP_WEBHOOK_SECRET` | Validación de `x-signature`. |
| `MP_PREFERENCE_TTL_MINUTES` | Vigencia de la preferencia (30 por defecto, máximo 1440). |
| `FRONTEND_URL` | `back_urls` y origen permitido por CORS. |
| `API_PUBLIC_URL` | URL pública del backend para el webhook. |
| `CLOUDINARY_URL` | Almacenamiento de imágenes. |
| `NEXT_PUBLIC_API_URL` | URL de la API para el frontend. |
| `PORT`, `NODE_ENV` | Puerto y entorno. |

## 14. Infraestructura, datos y despliegue

- **Desarrollo:** `docker compose up --build` levanta PostgreSQL, API y frontend. También se puede correr solo Postgres en Docker (o instalado) y backend y frontend con Node.
- **Migraciones:** `npx prisma migrate dev` en desarrollo y `npx prisma migrate deploy` al desplegar. No se usa `prisma db push`. Todo cambio de schema viene con su migración versionada.
- **Seeds:** `npm run db:seed` (administrador y precios del personalizador, idempotente) y `npm run db:seed:demo` (3 productos DEMO con talles S a XXL, precios y stock de ejemplo; idempotente; se niega a correr en producción). `npm run cleanup:validation` borra solo los datos de validación (usuarios `valida-*`, `escalada-*`, `fase1-*`), con confirmación y modo `--dry-run`.
- **Producción:** backend (Railway o Fly.io) con PostgreSQL administrado, frontend (Vercel), HTTPS, Cloudinary como almacenamiento persistente, credenciales de producción de Mercado Pago separadas de las de prueba, `API_PUBLIC_URL` público para el webhook y `migrate deploy` antes de arrancar la API.
- Las cuentas de prueba de Mercado Pago (vendedor y comprador) y de Cloudinary se crean desde sus portales de desarrolladores.

## 15. Pruebas

- **Backend (Jest):** pruebas unitarias de auth, catálogo, checkout (precios, stock, zona, concurrencia, propiedad), pedidos (transiciones, cancelación, IDOR), pagos (preferencia, webhook, firma, idempotencia, montos), diseños, uploads y precios.
- **Frontend (Vitest):** carrito (persistencia, migración, revalidación), validaciones y lógica de checkout.
- **Smoke HTTP (`scripts/smoke.mjs`):** matriz de acceso por actor (sin token, cliente, administrador), IDOR entre clientes, uploads inválidos y traversal, recorrido completo de efectivo, casos de error (sin stock, fuera de zona, precio manipulado, transición inválida) y concurrencia (10 checkouts por el último ítem; 5 cancelaciones simultáneas).
- **Rendimiento:** HU1 con `npm run perf:catalog`; HU3 con el procedimiento de `docs/presentacion/guias/rendimiento.md`.
- **Guía de pruebas manuales:** casos numerados con precondición, pasos y resultado esperado para cada RF, RN y caso de error.
- **e2e automatizado (deseable):** Playwright sobre el recorrido catálogo → personalizador → carrito → login → checkout → pedido en el panel admin.
- **Mercado Pago real:** probar con cuentas de prueba el redirect, el webhook (con túnel o URL pública) y los estados approved, pending y rejected.

## 16. Entregables académicos del TFI

- **Documentos:** plan de trabajo y documento de requerimientos en `docs/`; propuesta al cliente; ERD/MER, modelo relacional y diccionario de datos; wireframes de las pantallas principales (catálogo, personalizador, checkout, panel admin, mis pedidos); diagrama de arquitectura; Gantt y PERT.
- **Documentación técnica:** `README.md`, `docs/presentacion/guias/despliegue.md`, `docs/pedidos-y-pagos.md`, `docs/presentacion/guias/rendimiento.md`, `docs/presentacion/guias/PENDIENTES.md`, `AGENTS.md`.
- **Documentación de uso:** manual de usuario (cliente y administrador, con capturas) y guía de pruebas manuales.
- **Gestión:** tablero Kanban en Jira (To Do / In Progress / In Review / Done), uno por integrante y uno general; GitHub con repositorio, ramas por funcionalidad (`feature/<módulo>`), versionado SemVer (`v0.1.0`, `v0.2.0`, ...), Issues con etiquetas (`bug`, `feature`, `documentación`) para HU1 a HU12 y registro de incidencias; bitácora de evolución.
- **Presentación final del TFI.**
- **Planificación original:** 285 h en 5 etapas (relevamiento 20 h, diseño 30 h, programación 170 h en 6 sprints, testing 35 h, despliegue y documentación 30 h). Sprints: 1 base técnica; 2 HU6 y HU7; 3 HU1 y HU2; 4 HU3, HU4 y HU5; 5 HU8, HU9 y HU10; 6 HU11 y HU12.

## 17. Convenciones de trabajo

- Ramas cortas desde `main` actualizado (`feature/<tarea>` o `fix/<tarea>`), Pull Request pequeño con revisión de otro integrante y `git pull --rebase origin main` antes de pushear.
- Commits al estilo convencional (`feat:`, `fix:`, `chore:`, `docs:`, `test:`), uno por cambio lógico.
- Avisar antes de tocar archivos compartidos (layout, navbar, estilos globales, `app.module.ts`, `main.ts`, `schema.prisma`, `docker-compose.yml`).
- Después de cada cambio: build, lint y tests de backend y frontend en verde.

## 18. Criterio de "proyecto completo"

El proyecto está completo cuando, desde un clon limpio y siguiendo solo el README, se puede:

1. Levantar el entorno, aplicar migraciones y cargar los seeds.
2. Como visitante, navegar el catálogo y usar el personalizador.
3. Registrarse, iniciar sesión, agregar productos de catálogo y diseños personalizados al carrito, y completar el checkout con efectivo y con Mercado Pago (sandbox).
4. Como administrador, ver el pedido, filtrarlo por estado y avanzarlo hasta `ENTREGADO`, y ocultar o editar productos y precios del personalizador.
5. Como cliente, ver el estado actualizado en "Mis pedidos" y cancelar un pedido pendiente recuperando el stock.
6. Comprobar que ningún endpoint administrativo responde a un cliente o a un visitante, y que un cliente no accede a recursos de otro.
7. Ver build, lint y tests en verde, el smoke HTTP sin fallas, y la documentación y los entregables académicos de la sección 16 presentes.

## 19. Glosario

- **Talle:** tamaño de la remera (S, M, L, XL, XXL).
- **Remera de feria / de catálogo:** diseño ya producido, con stock.
- **Remera a medida / personalizada:** diseño del cliente, confeccionado a pedido.
- **Mockup 2D:** simulación plana del diseño sobre una remera lisa.
- **Encuentro local:** entrega en mano, con pago en efectivo, dentro de la zona de cobertura.
- **Envío en el día:** entrega el mismo día, solo dentro de la zona de cobertura.
- **Zona de cobertura:** conjunto de localidades habilitadas para efectivo y envío en el día.
- **Preferencia:** objeto de Mercado Pago que describe la compra y genera el link de pago de Checkout Pro.
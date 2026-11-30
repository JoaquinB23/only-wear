# Auditoría del estado de Only Wear

**Corte:** 7 de noviembre de 2026. **Base revisada:** `main` local (`0fe4061`, igual a `origin/main`) más el árbol de trabajo presente. La auditoría no modifica código fuente. Las modificaciones preexistentes del árbol de trabajo se detallan en la sección 3.

## 1. Resumen ejecutivo

- **Avance estimado: ~40 %** de los requerimientos tienen alguna implementación en al menos una capa; no equivale a un MVP integrado.
- El backend compila, pero el build de producción del frontend falla y 4 pruebas unitarias del backend fallan.
- La compra de catálogo se corta antes del carrito; la personalizada llega solo a un carrito local, sin checkout ejecutable.
- `POST /checkout` está escrito, pero su módulo no está registrado; los endpoints administrativos no aplican autenticación ni autorización.
- El esquema y las 2 migraciones coinciden con la base consultada; Docker no pudo iniciar backend/frontend porque el puerto 3001 ya estaba ocupado.

## 2. Matriz de requerimientos

`HECHO` se reserva para comportamiento integrado y verificado funcionando. No asigno ese estado: los builds/pruebas y el entorno actual no permiten certificar un flujo completo.

| Req. | Estado | Evidencia y límite observado | Responsable original |
|---|---|---|---|
| RF-01 Catálogo de feria, talles, precios y stock | PARCIAL | `GET /catalog` y `GET /catalog/:id` leen productos/talles en [catalog.service.ts](../../../backend/src/catalog/catalog.service.ts); [catálogo](../../../frontend/src/app/catalogo/page.tsx) y [detalle](../../../frontend/src/app/catalogo/%5Bid%5D/page.tsx) llaman a la API. Integración de código presente, endpoint no probado contra una sesión HTTP de la app. | Santiago |
| RF-02 Precio independiente por talle | PARCIAL | `TalleProducto.precio` y `@@unique([productoId,talle])` en [schema.prisma](../../../backend/prisma/schema.prisma); catálogo y detalle muestran precios por variante. | Santiago |
| RF-03 Alta, edición y ocultamiento admin | PARCIAL | CRUD/visibilidad en [catalog.controller.ts](../../../backend/src/catalog/catalog.controller.ts) y [admin/productos](../../../frontend/src/app/admin/productos/page.tsx). Las rutas tienen metadata `@Roles`, pero no guard; el frontend no envía JWT. | Santiago |
| RF-04 Subir imagen y verla sobre remera | SOLO FRONTEND | [personalizador](../../../frontend/src/app/personalizador/page.tsx) valida/sube archivo localmente y lo superpone sobre un mockup SVG; no persiste el diseño. | Fabián |
| RF-05 Reposicionar y escalar diseño | SOLO FRONTEND | El personalizador implementa arrastre con Pointer Events y controles de escala; no usa Fabric.js aunque la dependencia está instalada. No medí rendimiento en dispositivos. | Fabián |
| RF-06 Seleccionar talle y actualizar precio | PARCIAL | El personalizador consulta `GET /catalog` y toma precio/stock de la variante seleccionada; usa `sampleSizes` con precios ficticios si la API falla o no hay productos. | Fabián |
| RF-07 Agregar diseño personalizado al carrito | PARCIAL | El diseño se agrega a Zustand/local memory como imagen de vista previa y precio. No existe endpoint de guardado de `DisenioPersonalizado`; el ítem no queda listo para `POST /checkout`. | Fabián |
| RF-08 Registro e inicio de sesión | PARCIAL | `POST /auth/register` y `/auth/login`, bcrypt/JWT en [auth.service.ts](../../../backend/src/auth/auth.service.ts); [login](../../../frontend/src/app/login/page.tsx) los llama y guarda el token en `localStorage`. El token no se reenvía a la API y las pruebas unitarias de auth fallan. | Joaquín |
| RF-09 Historial/estado de pedidos del cliente | NO EXISTE | No hay `GET /orders/me` ni página “Mis pedidos”. `GET /orders` lista pedidos sin filtrar por usuario y está pensado para administración. | Joaquín |
| RF-10 Carrito mixto catálogo + personalizado | PARCIAL | El carrito visible usa [cart-store.ts](../../../frontend/src/store/cart-store.ts) solo para diseños personalizados; la ficha de catálogo no agrega productos. Backend `/cart` es ESQUELETO; el DTO de checkout sí acepta ambos tipos, pero el endpoint está desconectado. | Joaquín |
| RF-11 Mercado Pago Checkout Pro | PARCIAL | Hay preferencia, webhook y sync en [payments.controller.ts](../../../backend/src/payments/payments.controller.ts) y [payments.service.ts](../../../backend/src/payments/payments.service.ts). No hay UI conectada; `MP_ACCESS_TOKEN` del entorno local es de prueba/placeholder y `API_PUBLIC_URL` está vacío, por lo que no verifiqué un pago ni webhook reales. | Joaquín |
| RF-12 Efectivo con encuentro local en Resistencia | PARCIAL | Validación en `CheckoutService.validarEntregaYPago`; el módulo de checkout no está registrado en `AppModule` y no hay formulario frontend. | Joaquín |
| RF-13 Envío en el día dentro de zona | PARCIAL | Validación en [checkout.constants.ts](../../../backend/src/checkout/checkout.constants.ts) y `CheckoutService`; hoy la zona configurada contiene solo “resistencia”. Endpoint/UI no disponibles. | Joaquín |
| RF-14 Estados visibles a admin y cliente | SOLO BACKEND | Enum y transiciones en schema y [orders.service.ts](../../../backend/src/orders/orders.service.ts). La vista `/admin/pedidos` usa pedidos ficticios; no existe vista de cliente. | Santiago |
| RF-15 Admin actualiza estado | SOLO BACKEND | `PATCH /orders/:id/status` aplica transiciones y control concurrente. La página admin cambia datos de `demo-store`, no llama a ese endpoint. | Santiago |
| RF-16 Panel admin controla exhibición | PARCIAL | [admin/productos](../../../frontend/src/app/admin/productos/page.tsx) llama a CRUD/visibilidad del catálogo real; no está protegido por roles y el build frontend falla. | Santiago |
| RF-17 Pedidos filtrados por estado | SOLO BACKEND | `GET /orders?estado=...` valida y filtra en backend. La pantalla admin filtra datos hardcodeados en [demo-store.ts](https://github.com/JoaquinB23/only-wear/blob/0fe4061/frontend/src/lib/demo-store.ts), no consume el endpoint. | Santiago |
| RNF-01 Responsive | SOLO FRONTEND | Hay breakpoints y estilos adaptables en [only-wear.css](../../../frontend/src/app/only-wear.css) y [globals.css](https://github.com/JoaquinB23/only-wear/blob/0fe4061/frontend/src/app/globals.css); no se validó visualmente en navegadores/dispositivos. | Transversal |
| RNF-02 HTTPS y no guardar tarjetas | PARCIAL | No hay campos ni persistencia de tarjeta; el pago se deriva a Checkout Pro. No hay terminación HTTPS/TLS en Compose ni configuración de despliegue; el entorno usa HTTP. | Joaquín |
| RNF-03 Contraseñas hasheadas | PARCIAL | `bcrypt.hash(..., 10)` y `bcrypt.compare` en [auth.service.ts](../../../backend/src/auth/auth.service.ts); login web conectado, pero build/tests impiden darlo por completo verificado. | Joaquín |
| RNF-04 Previsualización fluida | SOLO FRONTEND | Vista interactiva local en el personalizador, pero no usa Fabric.js ni tiene mediciones de fluidez/performance. | Fabián |
| RNF-05 Preparar rol vendedor | SOLO BACKEND | `Rol.VENDEDOR` ya existe en [schema.prisma](../../../backend/prisma/schema.prisma); no existe guard que aplique roles. | Joaquín |

### Endpoints encontrados

La tabla refleja los controladores de `main`. Las rutas de checkout aparecen en código, pero **no se registran en la aplicación**.

| Método | Ruta | Guard/metadata | Implementación |
|---|---|---|---|
| GET | `/` | Ninguno | Real: respuesta “Hello World!”. |
| POST | `/auth/register` | Ninguno | Real: crea usuario, hash bcrypt y JWT. DTO tiene decoradores, pero no hay `ValidationPipe` global ni local en este controller. |
| POST | `/auth/login` | Ninguno | Real: valida credenciales y firma JWT. |
| GET | `/catalog` | Ninguno | Real: productos visibles con variantes. |
| GET | `/catalog/:id` | Ninguno | Real: producto visible por UUID. |
| GET | `/catalog/admin` | `@Roles(ADMINISTRADOR)`; **sin guard** | Real: incluye ocultos; accesible sin login. |
| GET | `/catalog/admin/:id` | `@Roles(ADMINISTRADOR)`; **sin guard** | Real; accesible sin login. |
| POST | `/catalog` | `@Roles(ADMINISTRADOR)`; **sin guard** | Real: crea producto y talles. |
| PATCH | `/catalog/:id` | `@Roles(ADMINISTRADOR)`; **sin guard** | Real: actualiza producto/talles. |
| PATCH | `/catalog/:id/visibility` | `@Roles(ADMINISTRADOR)`; **sin guard** | Real: cambia visibilidad. |
| DELETE | `/catalog/:id` | `@Roles(ADMINISTRADOR)`; **sin guard** | Real: oculta producto. |
| POST | `/catalog/:productId/talles` | `@Roles(ADMINISTRADOR)`; **sin guard** | Real: crea variante. |
| PATCH | `/catalog/:productId/talles/:sizeId` | `@Roles(ADMINISTRADOR)`; **sin guard** | Real: actualiza precio/stock. |
| DELETE | `/catalog/:productId/talles/:sizeId` | `@Roles(ADMINISTRADOR)`; **sin guard** | Real: elimina variante con chequeo de items asociados. |
| POST | `/cart` | Ninguno | Esqueleto: devuelve string de ejemplo, no persiste. |
| GET | `/cart` | Ninguno | Esqueleto: devuelve string de ejemplo. |
| GET | `/cart/:id` | Ninguno | Esqueleto: solo interpola ID numérico. |
| PATCH | `/cart/:id` | Ninguno | Esqueleto: devuelve string de ejemplo. |
| DELETE | `/cart/:id` | Ninguno | Esqueleto: devuelve string de ejemplo. |
| GET | `/orders` | `@Roles(ADMINISTRADOR)`; **sin guard** | Real: lista y filtra por estado, pero expuesto sin autorización. |
| GET | `/orders/:id` | `@Roles(ADMINISTRADOR)`; **sin guard** | Real: consulta pedido, sin autorización. |
| PATCH | `/orders/:id/status` | `@Roles(ADMINISTRADOR)`; **sin guard** | Real: valida transiciones, sin autorización. |
| POST | `/checkout` | `JwtAuthGuard` en controller | Servicio real en código, pero no montado: `CheckoutModule` se importa y no aparece en `AppModule.imports`; devuelve 404 en esta app. |
| POST | `/payments/preference` | `JwtAuthGuard` | Real: crea preferencia si hay token de MP y pedido propio pagable. |
| POST | `/payments/webhook` | Sin JWT (esperable para proveedor), sin verificación de firma | Real: consulta el pago a MP; captura/loguea errores y responde 200. |
| GET | `/payments/sync?paymentId=...` | `JwtAuthGuard` | Real: consulta pago y sincroniza pedido del usuario. |

No encontré registro de `SwaggerModule`/`DocumentBuilder` en `backend/src`; por lo tanto `/api`, aunque lo afirma el README, **no está configurado en el código inspeccionado**. No existe endpoint para guardar diseños personalizados ni historial por usuario.

### Frontend: rutas e integración efectiva

Rutas de App Router: `/`, `/catalogo`, `/catalogo/[id]`, `/personalizador`, `/login`, `/admin`, `/admin/productos`, `/admin/pedidos`. No existen `/cart`, `/checkout` ni `/mis-pedidos`.

- **Llamadas reales:** catálogo/listado y detalle llaman a `apiService.getProductos/getProducto`; admin productos ejecuta operaciones CRUD; login hace `fetch` a `/auth/register` y `/auth/login`; el personalizador solo consulta catálogo.
- **Sin conexión:** `apiService` contiene métodos de pedidos, pero ninguna vista los usa. No se envía Authorization Bearer. Admin pedidos usa `demo-store`; homepage muestra tarjetas hardcodeadas; ficha de producto muestra mensaje de demostración y no lo agrega al carrito.
- **Carrito duplicado:** la app montada usa `SiteCart` y `store/cart-store.ts` (local, no persistido); existen otro `store/useCartStore.ts`, `Navbar.tsx` y `CartDrawer.tsx` con otro estado/persistencia. El personalizador no usa ese segundo store.
- La subida a medida es una data URL local; el carrito recibe preview PNG, talle y precio, no un registro `DisenioPersonalizado` recuperable desde servidor.

### Schema Prisma y migraciones

- [schema.prisma](../../../backend/prisma/schema.prisma) cubre usuarios, roles, catálogo y precios/stock por talle, diseño personalizado, pedidos, pagos, entrega e items. Las dos migraciones son `20260926193927_init` y `20261017052619_pedido_direccion_pago`.
- `prisma migrate status` contra PostgreSQL local (puerto Compose 5433) indicó **2 migraciones encontradas y schema up to date**. `prisma migrate diff` de la base conectada al schema devolvió **“This is an empty migration”**: no se observó drift.
- La primera consulta usando la URL local sin override falló con `P1001` porque `backend/.env` apunta a `localhost:5432`, mientras Compose publica PostgreSQL en `5433`. Con el puerto correcto la consulta fue exitosa.
- Limitación de integridad, no drift: `ItemPedido.talleProductoId` y `disenioPersonalizadoId` son escalares sin relaciones/FK; tampoco hay constraint que exija exactamente una referencia según `tipo`. El borrado de talles hace un conteo susceptible a carrera, señalado como TODO en el servicio.
- Compose ejecuta `prisma db push`, no `prisma migrate deploy`; para despliegue conviene decidir y usar una única estrategia de migraciones.

### Seguridad y calidad

- **Crítico para cualquier entorno compartido:** los controllers de catálogo y pedidos tienen metadata `@Roles`, pero no aplican `JwtAuthGuard` ni hay `RolesGuard`. Escrituras de catálogo, listado de pedidos y cambio de estado quedan públicos. No exponer la API así.
- `.env` raíz y `backend/.env` existen localmente y están ignorados por Git. En el repositorio solo está versionado `.env.example`; no encontré credenciales reales en archivos versionados durante esta revisión. Los valores locales no se reproducen aquí. El token MP local es placeholder/de prueba.
- CORS toma un origen desde `FRONTEND_URL`; el valor local no coincide con el puerto `localhost:3002` que publica el Compose actual. Verificarlo antes de usar el navegador. `API_PUBLIC_URL` está vacío, por lo que no queda configurada la URL de webhook en la preferencia.
- Hay DTOs con validadores, pero no `app.useGlobalPipes`; auth, pagos y checkout no activan pipe propio. Solo catálogo y pedidos configuran `ValidationPipe`. Los validadores declarados en los otros DTO no se aplican automáticamente.
- JWT queda en `localStorage` y el cliente no lo agrega a requests; los endpoints protegidos de checkout/pagos no pueden integrarse desde la interfaz actual. No hay HTTPS configurado.
- El webhook no valida firma `x-signature`; consulta el pago con las credenciales de MP antes de actualizar estado, lo que evita confiar directamente en el body, pero falta verificar autenticidad del aviso.

## 3. Estado por persona

Git cuenta en `main` **8 commits no merge de `JoaquinB23`, 4 de `Hl2Fietan` y 2 de `Fabian Trangoni`**. La identidad de `Hl2Fietan` no coincide exactamente con el login `Hl2Feitan` que aparece como autor de PRs; atribuir esos commits a Santiago Pibernus es una inferencia por el reparto/PR, no una identidad verificada.

### Santiago Pibernus — atribución probable `Hl2Fietan` / `Hl2Feitan`

- **Entregado:** catálogo y operaciones de pedidos en `backend/src/catalog/` y `backend/src/orders/`; panel de productos y pantallas de tienda/admin. PRs #1 y #6 figuran mergeados.
- **Pendiente del módulo:** proteger rutas admin; conectar pedidos admin a API; reemplazar pedidos demo; añadir historial por usuario coordinando con Joaquín; el CTA de la ficha no agrega producto al carrito.
- **Fuera del reparto original:** commits atribuidos a `Hl2Fietan` incluyen [personalizador](../../../frontend/src/app/personalizador/page.tsx), [carrito local](../../../frontend/src/store/cart-store.ts), [SiteCart](../../../frontend/src/components/site-cart.tsx), home/layout/estilos y [CORS](../../../backend/src/main.ts); también tocó [Roles metadata](../../../backend/src/common/decorators/roles.decorator.ts).

### Fabián Trangoni

- **Entregado:** base del personalizador 2D e integración visual. En `main` hay 2 commits no mergeados por autor; el personalizador actual es una implementación local React/SVG/Pointer Events, no Fabric.js.
- **Pendiente del módulo:** persistir imagen/posición/escala, calcular precio del personalizado desde servidor, enlazar carrito a pedido, probar fluidez; la UI ofrece precio fallback ficticio.
- **Fuera del reparto original / rama:** cambios en [home](../../../frontend/src/app/page.tsx), [catálogo](../../../frontend/src/app/catalogo/page.tsx), [layout](../../../frontend/src/app/layout.tsx), [login](../../../frontend/src/app/login/page.tsx), [Navbar](https://github.com/JoaquinB23/only-wear/blob/0fe4061/frontend/src/components/Navbar.tsx), el store alternativo y estilos/paquetes/configuración. `origin/feature/personalizador` conserva 2 commits no incluidos en `main` (`aeab401`, `4f5f00c`); modifican assets y también home/layout/catálogo, archivos que ya divergen en main.

### Joaquín Bordon — `JoaquinB23`

- **Entregado:** modelo/migraciones, auth/JWT/bcrypt, carrito backend esqueleto, checkout service y Mercado Pago. PRs #2, #3, #4 y #5 aparecen mergeados; los commits posteriores de checkout/pagos también están en `main`.
- **Pendiente del módulo:** registrar `CheckoutModule`; endpoint/almacenamiento de diseño personalizado; integrar carrito, login/token, checkout/pago y `/orders/me`; corregir tests de auth/pagos; no hay UI de checkout.
- **Fuera del reparto original:** [schema y migraciones](../../../backend/prisma/schema.prisma), catálogo/pedidos (`backend/src/catalog/`, `backend/src/orders/`), bootstrap/Prisma, [README](../../../README.md), Compose/Docker y estructura/páginas iniciales del frontend. La implementación de auth/checkout/pagos no está completa de punta a punta.

### Estado Git conjunto

- `main` local coincide con `origin/main`. `feature/auth` y `feature/catalog` remotas no tienen commits propios pendientes respecto de main. `origin/feature/personalizador` está divergida: **6 commits detrás y 2 delante**; no hay otros refs remotos sin merge.
- En la rama de personalizador hay modificaciones divergentes en 3 rutas compartidas: `frontend/src/app/catalogo/page.tsx`, `frontend/src/app/layout.tsx` y `frontend/src/app/page.tsx`. No detecté archivos duplicados como copias paralelas ni conflictos en el índice (`git ls-files -u` vacío); sí riesgo de perder cambios al integrar esos archivos.
- Hay 6 PRs históricos (#1–#6), todos cerrados/mergeados. `git diff --check` no encontró errores de whitespace. No se observaron conflictos de merge activos.
- El árbol ya estaba sucio antes de la auditoría: modificados `backend/tsconfig.build.tsbuildinfo`, `docker-compose.yml`, `docker/backend.Dockerfile`, `docker/frontend.Dockerfile`, `frontend/package.json` y `frontend/package-lock.json`; sin seguimiento `backend/.dockerignore` y `frontend/.dockerignore`. No los atribuyo a una persona ni los revertí.

## 4. Flujo de compra de punta a punta

1. **Catálogo:** `/catalogo` consulta `GET /catalog`; el detalle consulta API, pero sus tarjetas de portada/home son datos fijos.
2. **Compra de catálogo:** la ficha permite elegir talle/precio, pero “Elegir esta prenda” solo muestra un mensaje de demostración. **Este es el primer corte para la compra de catálogo:** no agrega al carrito.
3. **Personalización:** permite cargar/arrastrar/escalar y obtener precio por talle si hay catálogo. Al fallar el catálogo utiliza talles/precios de ejemplo.
4. **Carrito personalizado:** el diseño se guarda solo en el store local. La bandeja declara que no procesa pagos ni crea pedidos; no hay botón que lleve a checkout.
5. **Registro/login:** existe `/login` y llama backend, pero la navegación global no ofrece enlace de acceso; el token guardado no se envía luego.
6. **Checkout/pago:** no existe ruta frontend. Aun si se invocara manualmente, `POST /checkout` no está montado porque falta `CheckoutModule` en `AppModule`; el pago no puede iniciarse desde la UI.
7. **Seguimiento:** no hay vista “Mis pedidos”; el panel de pedidos muestra `demo-store`, aunque los endpoints backend existen.

**Primer bloqueo común antes de crear pedido:** no hay acción de checkout desde el carrito. Para catálogo se corta antes, en el CTA de detalle; para personalizado se corta al quedar en el carrito local.

## 5. Problemas bloqueantes y entregables

### Ejecución verificada

| Comando/acción | Resultado observado |
|---|---|
| `npm install` en `backend/` | Exitosa sin modificar lockfile (`--package-lock=false`); warning `EBADENGINE`: Node actual `v24.14.1`, requerido por paquetes Nest/Angular `^22.22.3 || ^24.15.0 || >=26.0.0`. El `postinstall` ejecuta `prisma skills sync`, pero Prisma responde `Unknown command "skills"`; el script `|| exit 0` oculta el fallo y npm finaliza exitosamente. |
| `npm install` en `frontend/` | Exitosa sin modificar lockfile (`--package-lock=false`). |
| `npm run build` en `backend/` | **Exitosa** después de instalar dependencias. |
| `npm run lint` en `backend/` | Exit 0 con 3 warnings: dos parámetros sin uso en `cart.service.ts`; `CheckoutModule` importado pero no usado en `app.module.ts`. Este último confirma que checkout no está montado. |
| `npm test -- --runInBand` en `backend/` | **Falla:** 4 suites fallidas, 7 aprobadas; 4 tests fallidos y 14 aprobados. Los tests de `AuthService`/`AuthController` y `PaymentsService`/`PaymentsController` no proveen `PrismaService`: `Nest can't resolve dependencies ... PrismaService ... is available in the RootTestModule`. |
| `npm run test:e2e -- --runInBand` en `backend/` | **Pasa:** 1 suite/1 test; solo verifica `GET /` y “Hello World!”, no compra ni persistencia. |
| `npm run build` en `frontend/` | **Falla** durante type-check en `frontend/src/store/useCartStore.ts:50`: `Type error: Object is possibly 'undefined'` en `updated[existingIndex].quantity`. Compilación JS previa sí termina. Warnings no bloqueantes: clave `tailwindcss` inválida en `next.config.js`, múltiples lockfiles y detección de raíz del monorepo. |
| `npm run lint` en `frontend/` | **No ejecutable de forma no interactiva:** `next lint` pregunta cómo configurar ESLint (“Strict/Base/Cancel”) y termina con exit 1; falta configuración ESLint lista para CI. |
| `docker compose config --quiet` | Pasa. |
| `docker compose up --build -d` | **Falla al publicar 3001:** `ports are not available ... bind: Only one usage of each socket address ... 0.0.0.0:3001`. PostgreSQL ya estaba levantado y healthy en `5433`; backend/frontend quedaron en estado Created y fueron retirados, sin eliminar ese PostgreSQL preexistente. Entorno completo no levantado. |
| Prisma status / diff | URL local original a `localhost:5432`: `P1001 Can't reach database server`. Al consultar el PostgreSQL de Compose en `localhost:5433`: “2 migrations found”, “Database schema is up to date”; diff al schema: “This is an empty migration”. El primer intento de diff con `--from-url` falló porque Prisma 7 lo removió; se reintentó con la opción vigente. |

No hay script de tests frontend; backend usa Jest, no Vitest. No hay Playwright. La instalación extra ejecutada inicialmente desde la raíz dejó un warning de tar (`TAR_ENTRY_ERROR UNKNOWN` al abrir `node_modules/semver/LICENSE`); no modificó archivos versionados.

### Entregables académicos

- **GitHub/versionado:** existe historial, ramas y PRs; 6 PRs mergeados. La rama remota de personalizador conserva 2 commits sin integrar. **Issues:** el repositorio consultado devuelve 0 issues. No se encontró workflow de CI en archivos versionados.
- **Jira/Kanban:** no hay referencias/configuración en el repo; acceso/estado externo **no verificable**.
- **Tests:** hay pruebas Jest unitarias y un e2e mínimo; 4 unitarias fallan. No existen Vitest ni Playwright.
- **Documentación:** README raíz y README backend; no encontré manual de usuario. README raíz está desactualizado: describe pagos sin rutas y checkout como inexistente pese a servicios/controladores actuales, además promete `/api` sin configuración Swagger en código.
- **Despliegue:** no hay configuración versionada de Railway/Fly.io/Vercel. No se verificó despliegue externo.

## 6. Prioridades para un MVP demostrable en dos semanas

Estimación conjunta: **47–69 horas**, sin incluir demoras de coordinación ni definición de reglas. Orden sugerido por bloqueo y dependencia:

| Orden | Trabajo y salida demostrable | Estimación | Asignación sugerida |
|---|---|---:|---|
| P0 | Resolver error de type-check frontend, dejar lint no interactivo y fijar versión Node/lockfiles para builds reproducibles. Verificar `npm run build` verde en ambos proyectos. | 3–5 h | Joaquín + Fabián |
| P0 | Implementar `JwtAuthGuard` + guard de roles y aplicarlos a todos los endpoints admin; añadir pipes/validación para auth, checkout y pagos. No desplegar antes de esto. | 4–6 h | Joaquín; Santiago valida panel |
| P0 | Registrar `CheckoutModule`; implementar endpoint autenticado para guardar `DisenioPersonalizado` con dueño, talle, imagen y precio calculado/validado por servidor. | 8–12 h | Joaquín + Fabián |
| P0 | Conectar un carrito común para catálogo y personalizado; agregar producto desde ficha; pantalla checkout que envíe JWT, dirección/localidad, entrega y pago a `POST /checkout`. | 8–12 h | Joaquín + Fabián |
| P1 | Conectar panel `/admin/pedidos` a `GET /orders`, filtro real y `PATCH /orders/:id/status`; dejar `demo-store` fuera del flujo real. | 6–8 h | Santiago |
| P1 | Añadir `GET /orders/me` y página de historial/estado del cliente; probar propiedad de pedidos. | 6–8 h | Joaquín + Santiago |
| P1 | Validar Checkout Pro con credenciales sandbox y URL pública de webhook; ensayar pago aprobado y efectivo/encuentro local. | 4–6 h | Joaquín |
| P1 | Agregar datos reproducibles y pruebas de flujo feliz/error (registro → diseño/producto → pedido → estado), guía de demo/manual mínimo y documentar despliegue/HTTPS. | 8–12 h | Equipo; pruebas compartidas |

## 7. Riesgos y decisiones pendientes del grupo

1. **Rama de personalizador:** acordar si se integra; revisar primero los 3 archivos compartidos con main (`page`, `layout`, `catalogo/page`) para evitar sobrescribir cambios de otra rama.
2. **Reglas geográficas:** confirmar si “zona” incluye solo Resistencia o Gran Resistencia/otras localidades; hoy el código solo incluye `resistencia`.
3. **Precio personalizado:** definir tabla/base de precios por talle y si color/tipo de prenda alteran precio; evitar confiar en precio enviado por frontend.
4. **Imágenes:** elegir almacenamiento persistente y límites/retención. `CLOUDINARY_URL` existe como variable de ejemplo, pero no hay integración; la vista previa en data URL no es un mecanismo operativo de persistencia.
5. **Pago/stock:** definir vencimiento de pedidos pendientes, reserva/liberación de stock al fallar o expirar MP, cancelaciones y quién confirma pedidos en efectivo.
6. **Transiciones:** el backend permite `PAGADO → ENVIADO` directo además de `PAGADO → EN_PRODUCCION`; confirmar si se exige siempre pasar por producción. El requisito RN-04 permite ambas salidas.
7. **Seguridad de demostración:** decidir que los endpoints admin no se expondrán hasta aplicar roles; acordar manejo de secretos, HTTPS y autenticación en la UI.
8. **Operación de base/despliegue:** escoger `migrate deploy` frente a `db push`, definir URL de API/CORS para frontend real, y quién administra credenciales sandbox y plataforma (Railway/Fly.io/Vercel).
9. **Gestión de equipo:** crear Issues con responsables/DoD y tablero Kanban visible; no hay Issues abiertos ni evidencia de Jira en el estado auditado.

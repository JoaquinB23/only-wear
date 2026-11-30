# Auditoría de verificación 2 — Only Wear

**Fecha:** 12 de noviembre de 2026.  
**Base:** [auditoria-estado.md](auditoria-estado.md), corte del 7/11/2026.
**Commit auditado:** `d834fd5` (`main`, igual a `origin/main` al comenzar).  
**Alcance:** inspección estática, tests/build/lint en un clon limpio y auditoría npm. No se modificó código fuente.

## 1. Resumen ejecutivo

Desde el corte anterior se integraron el guardado de diseños, subida de imágenes, precios personalizados por talle, checkout mixto, estados/cancelación de pedidos, paneles conectados a la API, carrito persistente con revalidación y mejoras del catálogo/home.

La integración se ve en el código y los tests unitarios pasan en el clon. **No pude verificar el arranque integrado ni hacer requests HTTP**: Docker Desktop no estaba ejecutándose, ningún servicio respondía en `3001`, `3002` o `5433`, y las migraciones/seed no pudieron conectarse a PostgreSQL. Por eso los checks de acceso, IDOR, flujo de efectivo y concurrencia real quedan explícitamente como **no verificados**.

Resultados ejecutables en el clon:

- Backend: build OK luego de generar Prisma, lint OK y **103/103 tests**.
- Frontend: build OK, lint exit 0 con warnings y **25/25 tests**.
- `npm audit --omit=dev`: backend **9 vulnerabilidades (7 high, 2 moderate)**; frontend **0**. La crítica del audit completo del backend es `handlebars`, dependencia de desarrollo de `ts-jest`, no incluida en el audit de producción.
- Docker, migraciones y seed: no completados por falta de Docker/PostgreSQL.

## 2. Seguridad de acceso y endpoints

La columna “Acceso observado en código” resume decoradores y chequeos leídos; **no equivale a una respuesta HTTP comprobada**. No se pudo enviar la matriz de requests sin token, como `CLIENTE` y como `ADMINISTRADOR`: para todas las rutas de la tabla el resultado HTTP es **no verificado**.

| Método | Ruta | Acceso observado en código | Propiedad / alcance | Prueba HTTP |
|---|---|---|---|---|
| GET | `/` | Público | No aplica | No verificado |
| POST | `/auth/register` | Público | Crea usuario autenticado por separado | No verificado |
| POST | `/auth/login` | Público | Emite token del usuario | No verificado |
| GET | `/auth/me` | JWT | Devuelve el usuario del token | No verificado |
| GET | `/catalog` | Público | Catálogo visible | No verificado |
| GET | `/catalog/:id` | Público | Producto visible; valida UUID | No verificado |
| GET | `/catalog/admin` | JWT + rol `ADMINISTRADOR` | Lista administrativa | No verificado |
| GET | `/catalog/admin/:id` | JWT + rol `ADMINISTRADOR` | Producto administrativo | No verificado |
| POST | `/catalog` | JWT + rol `ADMINISTRADOR` | Alta de producto | No verificado |
| POST | `/catalog/:productId/talles` | JWT + rol `ADMINISTRADOR` | Alta de talle/stock | No verificado |
| PATCH | `/catalog/:id/visibility` | JWT + rol `ADMINISTRADOR` | Cambia visibilidad | No verificado |
| PATCH | `/catalog/:productId/talles/:sizeId` | JWT + rol `ADMINISTRADOR` | Cambia variante | No verificado |
| PATCH | `/catalog/:id` | JWT + rol `ADMINISTRADOR` | Edita producto | No verificado |
| DELETE | `/catalog/:productId/talles/:sizeId` | JWT + rol `ADMINISTRADOR` | Elimina variante | No verificado |
| DELETE | `/catalog/:id` | JWT + rol `ADMINISTRADOR` | Oculta producto (no es un borrado físico) | No verificado |
| POST | `/checkout` | JWT | El pedido se crea con el usuario del token; el diseño personalizado debe pertenecerle | No verificado |
| GET | `/orders` | JWT + rol `ADMINISTRADOR` | Lista todos; admite filtro por estado | No verificado |
| GET | `/orders/mine` | JWT | Filtra por usuario del token | No verificado |
| GET | `/orders/:id` | JWT | Dueño o administrador; otro cliente recibe denegación según servicio | No verificado |
| PATCH | `/orders/:id/status` | JWT + rol `ADMINISTRADOR` | Actualiza transición de estado | No verificado |
| POST | `/orders/:id/cancel` | JWT | Dueño o administrador; solo pedido `PENDIENTE` | No verificado |
| POST | `/payments/preference` | JWT | El servicio valida dueño del pedido y método de pago | No verificado |
| POST | `/payments/webhook` | Sin JWT; firma `x-signature` si `MP_WEBHOOK_SECRET` está configurado | Notificación consultada contra Mercado Pago | No verificado |
| GET | `/payments/sync` | JWT | El servicio limita la sincronización a pedidos del usuario | No verificado |
| POST | `/disenios` | JWT | Crea diseño asignándolo al usuario del token | No verificado |
| GET | `/disenios/:id` | JWT | Dueño o administrador | No verificado |
| POST | `/uploads` | JWT | Cualquier usuario autenticado; no guarda una relación de propiedad del archivo | No verificado |
| GET | `/uploads/:filename` (estático) | Público, servido por Express Static | No comprueba dueño; las imágenes locales se sirven por URL | No verificado |
| GET | `/personalizador/precios` | Público | Precios vigentes | No verificado |
| PATCH | `/personalizador/precios/:talle` | JWT + rol `ADMINISTRADOR` | Modifica precio del talle | No verificado |

### IDOR, diseños e imágenes

- En el código, `GET /orders/:id` comprueba dueño o rol administrador; `/orders/mine` filtra por el ID autenticado. `POST /orders/:id/cancel` hace el mismo control antes de cancelar.
- El checkout comprueba que `disenioPersonalizadoId` pertenezca al usuario autenticado. `GET /disenios/:id` limita la lectura a dueño/administrador. Los servicios de preferencias y sincronización de pagos también comprueban pertenencia del pedido.
- **Sin requests HTTP no puedo certificar que esos controles respondan correctamente en ejecución ni descartar IDOR en todas las rutas.**
- Los archivos locales no guardan propietario; `/uploads/...` se sirve públicamente. Además, el diseño acepta URL `http(s)` o `/uploads/...` sin comprobar que la imagen corresponda a un upload del usuario. Esto no demuestra por sí solo acceso a un archivo secreto —las URLs son públicas—, pero **no hay una garantía de propiedad/privacidad por archivo**.
- El filtro de subida acepta MIME declarado `image/png`, `image/jpeg` y `image/webp`, y limita a 5 MiB. No encontré inspección de la firma real del archivo; un MIME declarado no prueba el contenido.
- El nombre local se genera con UUID y extensión derivada del MIME; no usa `originalname` como ruta. Express Static está montado sobre `backend/uploads`, pero no se probaron requests de traversal (`..`, codificación URL o separadores alternativos). Resultado de traversal: **no verificado**.

## 3. Usuario administrador, seed y pantallas `/admin`

- `backend/prisma/seed.mjs` crea/promueve un administrador por `ADMIN_EMAIL` y `ADMIN_PASSWORD`, con upsert. Si ya existe el email, lo promueve y conserva la contraseña existente.
- El [`.env.example`](../../../.env.example) define defaults conocidos: `admin@onlywear.local`, `admin12345` y un `JWT_SECRET` de ejemplo. Si se usa tal cual y se ejecuta el seed, las credenciales de administrador son predecibles; no es una configuración aceptable para un entorno expuesto. El secret conocido también vuelve posible falsificar tokens si se deja configurado.
- El seed es repetible para el administrador y los precios de personalización `S`, `M`, `L`, `XL`, `XXL`. **No crea productos, talles de catálogo ni stock**, por lo que no deja una tienda poblada reproducible.
- La ejecución del seed quedó **no verificada** por falta de PostgreSQL. No se creó ningún usuario ni se expusieron credenciales en una API.
- Las páginas `/admin` están envueltas por `AdminShell`, que redirige según rol en el cliente. No es una barrera de servidor: el control de seguridad efectivo debe ser el de la API. Las rutas administrativas de API sí llevan `JwtAuthGuard` + `RolesGuard` en el código; requests reales por rol: **no verificadas**.

## 4. Clon limpio, migraciones, build, lint y tests

Se clonó el commit auditado en una carpeta separada bajo el directorio de sesión y se copió el `.env.example` a `.env`. No se usó ni leyó el `.env` preexistente del workspace.

| Paso | Resultado |
|---|---|
| `docker compose up --build` en el clon | **Falló antes de construir/iniciar:** `unable to get image ... failed to connect to the docker API at npipe:////./pipe/dockerDesktopLinuxEngine ... The system cannot find the file specified.` |
| Disponibilidad local | `Test-NetConnection` a `localhost:3001`, `3002` y `5433`: los tres `TcpTestSucceeded=False`. |
| `npx prisma migrate deploy` | **Falló:** `P1001: Can't reach database server at localhost:5433`. No se aplicaron migraciones. |
| `npm run db:seed` | **Falló** al no poder conectar con PostgreSQL en `localhost:5433`. No se insertaron datos. |
| `npm ci` backend (clon) | Exit 0; instaló 771 paquetes. Hubo `EBADENGINE`: Node local `24.14.1`, algunos paquetes requieren `^24.15.0` o `^22.22.3`. El `postinstall` mostró `PrismaConfigEnvError: Cannot resolve environment variable: DATABASE_URL` aunque npm terminó exit 0. |
| `npx prisma generate` backend | OK al pasar una `DATABASE_URL` temporal para la generación; no requiere que la base esté arriba. |
| `npm run build` backend | El primer intento antes de generar Prisma falló con errores TS de cliente Prisma (`Rol`, modelos/propiedades no exportados). Después de `npx prisma generate`, **OK**. |
| `npm run lint` backend | **OK**, exit 0. |
| `npm test -- --runInBand` backend | **17 suites, 103 tests aprobados**. |
| `npm ci` frontend (clon) | **OK**, instaló 394 paquetes. |
| `npm run build` frontend | **OK**; warnings de `<img>`/`@next/next/no-img-element`. |
| `npm run lint` frontend | **OK**, exit 0; avisa que `next lint` está deprecado y muestra warnings de `<img>`. |
| `npm test` frontend | **3 archivos, 25 tests aprobados**. |

Incidentes de ejecución que no son fallos del producto:

- Un primer `npm ci` se ejecutó por error en el workspace existente en vez del clon: falló con `EPERM: operation not permitted, rmdir` sobre carpetas de `node_modules`. El postinstall modificó `.gitignore`; revertí solamente ese efecto y confirmé que el worktree volvió a `## main...origin/main` limpio. No quedó cambio en código.
- Un primer `npm test` también se lanzó desde la raíz, que no tiene script `test` (`npm error Missing script: "test"`); repetido en el backend del clon, pasó 103/103.
- No hubo contenedores iniciados ni datos creados en la base. El recorrido pedido por HTTP no se pudo ejecutar.

## 5. Matriz de RF/RNF y evidencia de integración

“Integrado en código” no significa aceptación funcional: todos los recorridos de usuario/API quedan **no verificados por HTTP** en esta auditoría.

| Requisito | Evidencia actual en el código | Estado de verificación |
|---|---|---|
| RF-01 Catálogo, talles, precios y stock | API `GET /catalog`; páginas `/catalogo` y `/catalogo/[id]` consultan la API. | Integración en código; HTTP no verificado |
| RF-02 Precio por talle | Variantes `TalleProducto`; catálogo y detalle muestran la variante seleccionada. | Código/tests; HTTP no verificado |
| RF-03 Administración de catálogo | CRUD, visibilidad y talles en API; `/admin/productos` usa `apiService`. | Código integrado; requests por rol no verificados |
| RF-04 Subir imagen y previsualizar | `/personalizador` sube archivo y superpone la imagen; `POST /uploads` y persistencia de diseño. | Código integrado; HTTP no verificado |
| RF-05 Posicionar/escalar | SVG + Pointer Events; escala UI 50–150 %. | Código integrado; interacción en navegador no verificada en esta auditoría |
| RF-06 Talle y precio actualizado | El personalizador consulta precios de servidor; el checkout vuelve a leer el precio vigente. | Código/tests; HTTP no verificado |
| RF-07 Guardar/agregar diseño | Diseño persistido; carrito conserva ID de diseño y el checkout recibe ese ID. | Código integrado; recorrido HTTP no verificado |
| RF-08 Registro/login | Link “Ingresar” en navbar; login/registro guardan JWT. `ApiService.request` agrega `Authorization` en cada request autenticada. | Evidencia estática; navbar/token no probados en navegador/HTTP |
| RF-09 Mis pedidos | `/mis-pedidos` llama `GET /orders/mine` y presenta estados y acciones. | Código integrado; HTTP no verificado |
| RF-10 Carrito mixto | Zustand admite artículos de catálogo y personalizados; checkout arma ambos tipos y API valida/precia. | Código/tests; recorrido HTTP no verificado |
| RF-11 Mercado Pago | Preferencia, webhook, sync y vuelta de Checkout Pro; tests Jest usan mocks. | Solo mocks; Mercado Pago real no verificado |
| RF-12 Efectivo/encuentro local | Checkout ofrece efectivo y encuentro; frontend y backend limitan localidad a Resistencia. | Código integrado; caso HTTP no verificado |
| RF-13 Envío en el día | Checkout solicita dirección y muestra disponibilidad según zona; backend vuelve a validar. | Código integrado; caso HTTP no verificado |
| RF-14 Estado visible al cliente/admin | `GET /orders/mine`, detalle de estado en `/mis-pedidos` y estados en panel admin. | Código integrado; flujo HTTP no verificado |
| RF-15 Admin cambia estado | `/admin/pedidos` llama `PATCH /orders/:id/status`; backend valida transiciones. | Código integrado; request real no verificado |
| RF-16 Admin controla exhibición | Panel de productos llama API para visibilidad. | Código integrado; request real no verificado |
| RF-17 Pedidos filtrados por estado | API admite `GET /orders?estado=...`; `ApiService.getPedidos` soporta el filtro. La pantalla admin actualmente descarga pedidos y filtra en memoria en el cliente. | Datos desde API; filtro UI local; filtro server-side desde UI no verificado |
| RNF-01 Responsive | Breakpoints y reglas en estilos del frontend. | Código; visual en dispositivos no verificado |
| RNF-02 HTTPS/no guardar tarjetas | No se recopilan datos de tarjeta; Checkout Pro delega el pago. Compose local usa HTTP y no hay despliegue/TLS configurado. | Sin HTTPS desplegado; cumplimiento de producción no verificado |
| RNF-03 Hash de contraseñas | Auth usa `bcrypt`. | Tests/build; flujo HTTP no verificado |
| RNF-04 Rendimiento del personalizador | Hay mediciones de desarrollo en [rendimiento.md](../guias/rendimiento.md). | Dev medido históricamente; producción/red real no verificada |
| RNF-05 Rol vendedor | Existe `VENDEDOR` en enum; no se encontró panel/permisos funcionales propios. | Parcial; no verificado funcionalmente |

## 6. Recorrido de efectivo y casos de error

**Recorrido HTTP de registro → login → checkout efectivo → cambios admin a `PAGADO`, `EN_PRODUCCION`, `ENVIADO` → cliente ve estado: no verificado.** No hubo API ni base disponibles; no se crearon cuentas/pedidos de prueba.

El código de frontend presenta las opciones de pago/entrega y consume las APIs; el backend tiene validación para precios, stock, localidad, propiedad y transición. Los siguientes resultados no se deben presentar como probados por HTTP:

| Caso solicitado | Evidencia disponible | Resultado HTTP |
|---|---|---|
| Stock insuficiente | Checkout usa transacción y reserva con `updateMany` condicionado a `stock >= cantidad`. | No verificado |
| Localidad fuera de zona | Servicio rechaza efectivo y envío en el día fuera de zona; UI también muestra error. | No verificado |
| Precio manipulado por cliente | Checkout vuelve a leer precios de catálogo/tabla personalizada del servidor; no toma precio del request. Hay tests unitarios de esos precios. | No verificado |
| Pedido ajeno | Servicio limita lectura/cancelación a dueño o admin; hay tests unitarios de lectura y cancelación ajenas. | No verificado |
| Cancelación duplicada | Transacción y update condicional impiden devolver stock dos veces; tests mockeados cubren pedido cancelado/concurrencia. | No verificado con dos requests reales |

### Concurrencia

- Dos checkouts simultáneos por la última unidad: el código realiza descuento condicional dentro de una transacción, pero no se pudo levantar PostgreSQL ni lanzar dos requests concurrentes. Resultado dinámico: **no verificado**.
- Dos cancelaciones del mismo pedido: `updateMany` condicional por estado y transacción; tests unitarios simulan que otra cancelación ganó la carrera y verifican no restaurar stock dos veces. No se ejecutó una carrera HTTP/DB real: **no verificado**.

## 7. Dependencias, secretos y README

| Comando/inspección | Resultado |
|---|---|
| `npm audit --omit=dev` backend | 9 vulnerabilidades reportadas: 7 high, 2 moderate, 0 critical. |
| `npm audit --omit=dev` frontend | 0 vulnerabilidades. |
| Audit completo backend | 36 total: 6 low, 20 moderate, 9 high, 1 critical. La crítica es `handlebars@4.7.9`, por `ts-jest`, que `npm explain handlebars` identifica como dependencia `dev`; no aparece en el audit `--omit=dev`. Por lo tanto, **la crítica detectada no afecta al árbol de producción según npm**, aunque permanecen 7 high reportadas en el árbol omitido de dev. |
| `.env` en historial | `git log --all` muestra `.env.example`; no encontré `.env` versionado. |
| Escaneo de patrones en historia | Se recorrieron 108 commits con patrones comunes para claves/tokens; hubo coincidencias en `backend/src/auth/auth.service.ts` y `backend/src/payments/{payments.service.ts,payments.service.spec.ts}`. Son coincidencias heurísticas de nombres/código, no prueba de una credencial activa. `gitleaks` no está instalado; **la ausencia de secretos no queda certificada**. |
| README y Swagger | README aclara que no hay Swagger UI montada. Tampoco se encontró ruta `/api`; la API se sirve en `3001` desde `/`. La documentación no promete Swagger en `/api`. |

No ejecuté `npm audit fix` ni actualicé dependencias.

## 8. Entregables del plan

Inventario de `docs/`: `README.md`, `PENDIENTES.md`, `PEDIDOS-Y-PAGOS.md`, `auditoria-estado.md`, `rendimiento.md` y este `auditoria-2.md`.

| Entregable | Estado encontrado |
|---|---|
| Documento fuente de requerimientos | No encontrado en el repositorio; señalado también en `AGENTS.md`/`PENDIENTES.md`. |
| Plan de trabajo | No encontrado en el repositorio. |
| ERD exportado | No encontrado en `docs/` ni en archivos tracked con nombre/extensión de diagrama; existe el schema Prisma, no un ERD entregable. |
| Wireframes | No encontrados en `docs/` ni entre archivos tracked consultados. |
| Manual de usuario | No encontrado. |
| Guía de pruebas manuales | No hay un documento de entrega separado; la skill `verificacion-y-reporte` incluye un recorrido de verificación. |
| Tablero / Issues | La consulta de GitHub Issues devolvió **0 issues**. Tablero de Projects: no verificado. |
| Despliegue | No hay configuración tracked de un proveedor/entorno productivo; el Compose disponible es local y ejecuta frontend/backend en modo desarrollo. Build Docker del proyecto no se pudo probar porque Docker no está activo. |
| HTTPS | No hay terminación TLS ni URL productiva configurada en el Compose revisado. Producción/HTTPS: no verificado. |

## 9. Cierre y próximos pasos

- **Código modificado:** no. No se creó commit.
- **No verificado:** Docker y servicios; migraciones/seed exitosos; todos los requests por rol; IDOR en ejecución; traversal; recorrido HTTP de efectivo; errores de checkout por HTTP; concurrencia real; Mercado Pago/Cloudinary reales; despliegue y HTTPS.
- **Documentación modificada:** este informe y la sección “Estado actual” de la skill `onlywear-contexto`, según la regla de cierre de fase.
- Para completar la verificación pendiente, iniciar Docker Desktop y repetir en el clon aislado el arranque, migraciones/seed, matriz HTTP, recorrido de efectivo y casos concurrentes. Recién después actualizar los estados “no verificado” con evidencia de requests y datos usados.
- Codacy MCP no estuvo disponible en esta sesión, así que no pude ejecutar `codacy_cli_analyze`. Para habilitarlo: reiniciar el MCP de la extensión; revisar Copilot → MCP en GitHub en <https://github.com/settings/copilot/features> (o el ajuste de la organización); si persiste, contactar a Codacy.

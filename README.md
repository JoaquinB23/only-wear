# Only Wear

Only Wear es una aplicación web para personalizar remeras y administrar un catálogo de productos. El repositorio contiene un frontend, una API REST y una base de datos PostgreSQL.

> El proyecto está en desarrollo. El catálogo, la autenticación, el checkout y la administración de pedidos ya están integrados; quedan pendientes el flujo de pagos con Mercado Pago y los diseños personalizados persistidos.

## Tecnologías

- **Frontend:** Next.js 15, React 19 y TypeScript.
- **Personalizador:** Fabric.js, para cargar, ubicar y escalar una imagen sobre una vista previa de remera.
- **Estado frontend:** Zustand está instalado como dependencia.
- **Backend:** NestJS 12 y TypeScript.
- **Persistencia:** PostgreSQL 16 y Prisma 7 (`@prisma/client` con el adaptador `pg`).
- **Autenticación:** JWT, Passport y `bcrypt` para el hash de contraseñas.
- **Validación y documentación:** `class-validator`, `class-transformer` y Swagger.
- **Entorno local en contenedores:** Docker Compose.

## Funcionalidades

### Implementadas

- Registro de usuarios e inicio de sesión. Las contraseñas se almacenan hasheadas y la API devuelve un token JWT que incluye el rol.
- Roles `CLIENTE` y `ADMINISTRADOR` aplicados con `JwtAuthGuard` + `RolesGuard` en catálogo y pedidos.
- Consulta del catálogo público y de sus variantes por talle.
- Administración del catálogo mediante operaciones para crear, editar, ocultar y consultar productos, además de administrar talles, precios y stock.
- Checkout autenticado que crea el pedido, valida stock y calcula el precio en el servidor.
- Pedidos: el cliente ve los suyos en `GET /orders/mine`; el administrador lista todos, filtra por estado y actualiza el estado con validación de transiciones.
- Interfaz del personalizador para cargar una imagen PNG/JPEG, moverla o escalarla sobre una remera y elegir talle.

### En desarrollo o pendientes de integración

- La persistencia de los diseños personalizados y la subida de imágenes a Cloudinary todavía no están implementadas: el personalizador arma la vista previa en el navegador.
- Los endpoints de `/cart` son respuestas de ejemplo; el carrito real vive en el frontend con Zustand y todavía no se persiste entre recargas.
- Mercado Pago tiene endpoints de preferencia, webhook y sincronización, pero falta probarlos contra el sandbox real con `MP_ACCESS_TOKEN`.

## Requisitos

- Node.js 20 o superior y npm.
- Docker Desktop con Docker Compose, o una instancia local de PostgreSQL 16.

## Ejecutar en local con Docker Compose

Es la forma más sencilla de iniciar la base de datos, la API y el frontend juntos. Desde la raíz del repositorio:

```powershell
Copy-Item .env.example .env
docker compose up --build
```

La primera ejecución instala las dependencias dentro de las imágenes, genera el cliente de Prisma y sincroniza el esquema de la base de datos. Una vez iniciados los servicios:

- Aplicación web: <http://localhost:3000>
- API: <http://localhost:3001>
- Documentación Swagger: <http://localhost:3001/api>
- PostgreSQL desde el equipo anfitrión: `localhost:5433`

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

2. Creá `backend/.env` con la conexión al puerto publicado por Compose y un secreto JWT propio:

   ```dotenv
   DATABASE_URL="postgresql://onlywear:onlywear@localhost:5433/onlywear"
   JWT_SECRET="reemplazar-por-un-secreto-largo"
   ```

   Si cambiaste usuario, contraseña o base de datos en `.env`, actualizá también `DATABASE_URL`. No uses el secreto de ejemplo en un entorno compartido o productivo.

3. Instalá dependencias, generá el cliente Prisma y sincronizá el esquema. En una terminal:

   ```powershell
   Set-Location backend
   npm install
   npx prisma generate
   npx prisma db push
   npm run start:dev
   ```

4. En otra terminal, instalá las dependencias del frontend e iniciá Next.js:

   ```powershell
   Set-Location frontend
   npm install
   $env:NEXT_PUBLIC_API_URL = "http://localhost:3001"
   npm run dev
   ```

   La interfaz quedará disponible en <http://localhost:3000>. `NEXT_PUBLIC_API_URL` indica la URL de la API que utilizará el cliente.

## Variables de entorno

| Variable | Uso |
| --- | --- |
| `POSTGRES_USER` | Usuario de PostgreSQL en Docker Compose. |
| `POSTGRES_PASSWORD` | Contraseña de PostgreSQL en Docker Compose. |
| `POSTGRES_DB` | Nombre de la base de datos en Docker Compose. |
| `DATABASE_URL` | URL de conexión de Prisma a PostgreSQL. Compose la configura para el contenedor del backend; para una ejecución local del backend debe definirse en `backend/.env`. |
| `JWT_SECRET` | Secreto usado para firmar y verificar tokens JWT. |
| `NEXT_PUBLIC_API_URL` | URL base de la API para el frontend. Compose usa `http://localhost:3001`. |
| `MP_ACCESS_TOKEN` | Access token de Mercado Pago (sandbox o producción). Sin este valor, los endpoints de pago devuelven un error controlado. |
| `CLOUDINARY_URL` | Reservada para la futura integración de almacenamiento de imágenes; todavía no se usa. |
| `ADMIN_EMAIL` | Email del administrador que crea `npm run db:seed`. |
| `ADMIN_PASSWORD` | Contraseña del administrador si el seed crea el usuario (mínimo 8 caracteres). |
| `ADMIN_NOMBRE` | Nombre visible del administrador creado por el seed. |

El archivo `.env.example` contiene valores para desarrollo local. No guardes credenciales reales en el repositorio.

## Crear un administrador de prueba

El seed usa `ADMIN_EMAIL`, `ADMIN_PASSWORD` y `ADMIN_NOMBRE` desde `backend/.env`. Con la base de datos levantada y las migraciones aplicadas:

```powershell
Set-Location backend
npm run db:seed
```

- Si el email no existe, crea el usuario con rol `ADMINISTRADOR` y la contraseña indicada.
- Si el email ya existe, solo lo promueve a `ADMINISTRADOR` y conserva su contraseña original.
- Los valores por defecto de desarrollo son `admin@onlywear.local` / `admin12345`.

Después podés iniciar sesión en <http://localhost:3000/login> y entrar al panel en `/admin`. Un usuario `CLIENTE` que intente abrir `/admin` es redirigido al login con un mensaje de permisos.

## API REST

La API corre por defecto en el puerto `3001`. La especificación interactiva de Swagger está publicada en `/api`.

### General y autenticación

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/` | Verifica la API y devuelve un saludo. |
| `POST` | `/auth/register` | Registra un usuario. Recibe `email`, `password` (mínimo 8 caracteres) y `nombre` opcional; devuelve `access_token` y `usuario` (incluido el rol). |
| `POST` | `/auth/login` | Inicia sesión con `email` y `password`; devuelve `access_token` y `usuario`. |
| `GET` | `/auth/me` | Requiere JWT. Devuelve los datos actuales del usuario autenticado, incluido su rol. |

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

### Carrito (prototipo)

| Método | Ruta | Descripción |
| --- | --- | --- |
| `POST` | `/cart` | Esqueleto de creación de carrito; no persiste datos. |
| `GET` | `/cart` | Esqueleto de listado; no consulta carritos reales. |
| `GET` | `/cart/:id` | Esqueleto de consulta por identificador numérico. |
| `PATCH` | `/cart/:id` | Esqueleto de actualización. |
| `DELETE` | `/cart/:id` | Esqueleto de eliminación. |

### Pedidos

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/orders` | Solo administrador. Lista todos los pedidos; acepta el filtro opcional `?estado=PENDIENTE`. |
| `GET` | `/orders/mine` | Requiere JWT. Lista los pedidos del usuario autenticado, del más reciente al más viejo. |
| `GET` | `/orders/:id` | Requiere JWT. Devuelve el pedido si pertenece al usuario o si quien consulta es administrador. |
| `PATCH` | `/orders/:id/status` | Solo administrador. Cambia el estado del pedido según las transiciones permitidas. |

Los estados posibles son `PENDIENTE`, `PAGADO`, `EN_PRODUCCION`, `ENVIADO` y `ENTREGADO`. El alta de pedidos se hace con `POST /checkout`.

### Checkout y pagos

| Método | Ruta | Descripción |
| --- | --- | --- |
| `POST` | `/checkout` | Requiere JWT. Crea el pedido, valida stock y calcula el total en el servidor. |
| `POST` | `/payments/preference` | Requiere JWT. Recibe `{ "pedidoId": "uuid" }` y devuelve el link de Checkout Pro. |
| `POST` | `/payments/webhook` | Notificación de Mercado Pago (sin JWT). Responde `200` rápido. |
| `GET` | `/payments/sync?paymentId=...` | Sincroniza el estado de un pago con el pedido. |

## Comandos útiles

Los comandos del backend se ejecutan desde `backend/`; los del frontend, desde `frontend/`.

| Proyecto | Comando | Uso |
| --- | --- | --- |
| Backend | `npm run start:dev` | Inicia NestJS en modo desarrollo con recarga. |
| Backend | `npm run build` | Compila la API. |
| Backend | `npm run db:seed` | Crea o promueve el administrador definido en `backend/.env`. |
| Backend | `npm test` | Ejecuta las pruebas unitarias. |
| Backend | `npm run test:e2e` | Ejecuta las pruebas end-to-end. |
| Frontend | `npm run dev` | Inicia Next.js en modo desarrollo. |
| Frontend | `npm run build` | Genera la compilación de producción. |
| Frontend | `npm run start` | Sirve la compilación de producción. |

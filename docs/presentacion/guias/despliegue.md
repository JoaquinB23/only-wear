# Despliegue para la presentación

Usá la rama `codex/documentacion-entrega` de GitHub en ambos proveedores. El entorno de presentación tiene su propia base, usuarios y pagos de prueba.

## API y base en Railway

1. Creá un proyecto de presentación y agregá un servicio PostgreSQL con volumen persistente (la instancia de presentación informó 18.7; Compose local usa 16). Agregá un segundo servicio para la API desde el repositorio. Dejá como raíz del servicio la raíz del repo. Railway detecta el `Dockerfile` de la raíz, construye la imagen de Nest y el contenedor aplica las migraciones antes de arrancar. En Settings del servicio, elegí el builder Dockerfile y configurá Healthcheck Path en `/`: Railway está retirando `railway.toml` y no conviene depender de él.
2. En la API, vinculá `DATABASE_URL` a la conexión privada del servicio PostgreSQL. Configurá `JWT_SECRET` con un secreto nuevo de al menos 32 caracteres. Definí `ADMIN_EMAIL`, `ADMIN_PASSWORD` (propia, mínimo 12 caracteres) y `ADMIN_NOMBRE` para el seed. La aplicación escucha en el `PORT` asignado por Railway.
3. Generá el dominio HTTPS de la API. Definí `API_PUBLIC_URL` con ese origen, sin barra final. Guardá `MP_ACCESS_TOKEN` del vendedor de prueba, `MP_WEBHOOK_SECRET` de la configuración de prueba, `CLOUDINARY_URL` para conservar estampas y `GEMINI_API_KEY` para las sugerencias.
4. Desde una terminal del contenedor desplegado, ejecutá una vez `npm run db:seed`. Ingresá desde la tienda con esa cuenta, configurá el precio fijo de la personalizada en $25.000 y cargá productos DEMO desde el panel con imagen, talles, stock y precio. El seed de catálogo ficticio tiene una protección para NODE_ENV=production.

## Tienda en Vercel

1. Importá el mismo repo con el preset Next.js, Node 22 y Root Directory `frontend`. Habilitá **Include files outside the root directory in the Build Step** para que el prebuild pueda leer `shared/zona-cobertura.json`.
2. Seleccioná la rama de presentación como Production Branch en la configuración de Git/entornos del proyecto. Configurá `NEXT_PUBLIC_API_URL` con el origen HTTPS de la API antes de compilar. Usá `npm ci` y `npm run build`. Un cambio de URL requiere un build nuevo.
3. Copiá el dominio estable de la tienda a `FRONTEND_URL` y `CORS_ORIGINS` en Railway y aplicá los cambios. En Mercado Pago Developers, entorno **Prueba**, registrá el evento Pagos en `https://<dominio-api>/payments/webhook`. Usá en Railway la firma de esa configuración.

## Verificación antes de la defensa

Abrí la tienda desde una red externa. Comprobá catálogo y login, generá una sugerencia de descripción, subí una estampa y verificá color y talle desde el pedido. En una compra sandbox, comprobá el retorno al dominio de la tienda y la coincidencia de total, estado e ID de pago entre el panel y Mercado Pago. Después de redesplegar la API, abrí ese pedido otra vez y comprobá que la imagen siga disponible desde Cloudinary.

Referencias: [configuración de Railway](https://docs.railway.com/config-as-code/reference) y [monorepos en Vercel](https://vercel.com/docs/monorepos).

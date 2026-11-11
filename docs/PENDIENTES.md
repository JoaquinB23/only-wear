# Pendientes y alcance no cubierto

Este archivo lista lo que queda fuera del alcance implementado, lo que falta probar contra servicios reales y la deuda técnica conocida. No reemplaza al documento de requerimientos: si hay diferencias, el documento y el cliente mandan.

## Mercado Pago

- **No probado contra Mercado Pago real.** En el entorno de desarrollo `MP_ACCESS_TOKEN` está vacío. Falta validar:
  - el redirect real a Checkout Pro;
  - el vencimiento efectivo de la preferencia (`expiration_date_to`) del lado de Mercado Pago;
  - la recepción real del webhook con `API_PUBLIC_URL` público;
  - los estados `pending`, `in_process` y `rejected` con pagos reales.
- La lógica está cubierta con Jest y el SDK mockeado (`backend/src/payments/payments.service.spec.ts`).
- **Reembolsos manuales.** Un pago aprobado sobre un pedido `CANCELADO`, con monto distinto o duplicado no se reembolsa automáticamente. Queda registrado en `revisionPago` y hay que revisarlo desde Mercado Pago.
- **Checkouts abandonados.** Solo se cancelan los pedidos huérfanos cuando falla la creación de la preferencia. Un pedido `PENDIENTE` cuyo pago nunca se completa sigue reservando stock hasta que el cliente o un administrador lo cancele. Un job de expiración queda fuera de v1.
- No hay conciliación automática entre pagos de Mercado Pago y pedidos más allá del webhook y `GET /payments/sync`.
- Para la entrega hay que crear una cuenta de prueba gratuita en el portal de desarrolladores de Mercado Pago y cargar `MP_ACCESS_TOKEN` y `MP_WEBHOOK_SECRET`.

## Cloudinary y archivos

- La subida está implementada: si `CLOUDINARY_URL` existe se usa Cloudinary; si falla o falta, se guarda en `backend/uploads` y se sirve por `/uploads`.
- Falta probar con una cuenta real de Cloudinary y definir la limpieza de imágenes huérfanas (por ejemplo, diseños creados y nunca usados en un pedido).
- No hay borrado de imágenes, análisis de contenido ni antivirus. Solo se aceptan PNG, JPEG y WebP de hasta 5 MB.
- En producción conviene usar almacenamiento persistente para el fallback local; el contenedor no garantiza conservar `backend/uploads` si se recrea sin volumen.
- Para la entrega hay que crear una cuenta gratuita de Cloudinary y cargar `CLOUDINARY_URL`.

## Diseños y precios personalizados

- La persistencia de diseños, el precio por talle (`PrecioPersonalizado`) y el checkout de ítems `PERSONALIZADO` ya están integrados.
- `DisenioPersonalizado.precio` es un snapshot. El checkout vuelve a leer `PrecioPersonalizado`; si un talle no tiene precio, rechaza el pedido.
- El panel de administración permite editar el precio por talle. Falta definir si los precios pueden quedar en cero, si hay audiencia de cambios y cómo se comunican los cambios de precio a pedidos ya creados.
- La zona de cobertura está en `shared/zona-cobertura.json` y hoy solo incluye Resistencia. Falta que el dueño decida si se suman Barranqueras, Fontana o Puerto Vilelas.

## Carrito

- El carrito vive en el frontend con Zustand y se persiste en `localStorage` con `version: 1` y `migrate`. Al cargar la página se revalida contra la API que cada ítem siga existiendo, tenga stock y mantenga el precio; si cambió algo se avisa al usuario y se actualiza el carrito. Si la red falla, el carrito se conserva.
- El almacenamiento está envuelto en `try/catch` y cae a memoria si `localStorage` está bloqueado (modo privado, cuota o SSR). El contador del carrito se renderiza después de montar para evitar errores de hidratación.
- El carrito se vacía al confirmar el pedido, no al cerrar sesión.
- El módulo `/cart` del backend fue eliminado: era un esqueleto que no persistía datos. El carrito real se arma en el frontend y se materializa al hacer `POST /checkout`.
- Queda pendiente definir si el carrito debe sincronizarse entre dispositivos para usuarios logueados; hoy es local al navegador.

## Rendimiento

- La medición repetible de HU1 está en `backend/scripts/perf-catalog.mjs` (`npm run perf:catalog`). La de HU3 se hace en el navegador con el procedimiento de `docs/rendimiento.md`.
- Resultados del 11/11/2026 en desarrollo: `GET /catalog` mediana 4,2 ms; pantalla de catálogo 323–401 ms en caliente; superposición del personalizador 20,9–21,3 ms; cambio de escala 6,6–9,9 ms. Ambas HU cumplen con margen.
- Falta repetir la medición contra el build de producción, con red real y throttling, antes de una aceptación formal.

## Limpieza de datos de validación

- `backend/scripts/cleanup-validation.mjs` (`npm run cleanup:validation`) borra solo usuarios `valida-*@onlywear.local`, `escalada-*@onlywear.local` y `fase1-*@onlywear.local`, con sus diseños, pedidos e ítems. Devuelve el stock de los pedidos `PENDIENTE`.
- Se niega a correr con `NODE_ENV=production`, muestra el detalle y pide escribir `BORRAR`. `-- --dry-run` muestra el plan sin borrar.
- El dry-run del 11/11/2026 encontró 5 usuarios, 12 pedidos, 13 ítems y 2 diseños. La ejecución real queda a cargo del responsable de la base; no se corrió durante esta fase.

## Alcance v1

- El rol `VENDEDOR` existe en el enum `Rol` para cumplir RNF-05, pero no tiene permisos ni pantallas propias.
- No hay recuperación de contraseña ni verificación de email.
- No hay integración con un servicio de email o notificaciones.
- No hay panel de reportes ni exportación de pedidos.

## Deuda técnica conocida

- **Swagger UI no está montado.** Los controladores usan decoradores de `@nestjs/swagger`, pero falta `SwaggerModule` y una ruta de documentación interactiva.
- **No hay tests end-to-end automatizados.** El script `npm run test:e2e` existe, pero no hay una suite que recorra catálogo → personalizador → carrito → login → checkout → pedido en admin. El flujo se validó manualmente en navegador el 11/11/2026; queda automatizarlo.
- **Contenido de la home resuelto.** La home usa `GET /catalog`, muestra solo productos visibles con stock y tiene estados de carga, error y catálogo vacío. Las imágenes remotas de Unsplash se reemplazaron por archivos locales y las del catálogo.
- **Andamiaje demo eliminado.** `demo-store.ts` y sus funciones se borraron; los tipos que se usaban pasaron a `lib/catalog-products.ts`. No queda la palabra “demo” en `frontend/src`.
- El dashboard del administrador puede mostrar `0` en el primer render por el timing del fetch; al releer muestra los datos reales.
- **Migraciones:** el backend usa `npx prisma migrate dev` para desarrollo y `npx prisma migrate deploy` para desplegar. Cualquier cambio de schema debe venir con su migración versionada. El compose y los Dockerfiles ya no usan `prisma db push`.
- **Dependencias:** `npm audit` reporta 6 vulnerabilidades moderadas en el frontend (`@typescript-eslint/*` y `minimatch`) y 36 en el backend (6 low, 20 moderate, 9 high, 1 critical). No se corrió `npm audit fix --force` porque propone cambios mayores. El frontend se mantuvo en 6 moderadas tras subir Vitest a 5.1.0 y `@types/node` a 24, lo que eliminó las 2 vulnerabilidades críticas de desarrollo que introducía Vitest 3. Hay que evaluar los upgrades mayores con el equipo antes de la entrega.
- **Documentos fuente:** el Plan de Trabajo y el documento de requerimientos no están dentro del repositorio. Hay que copiarlos a `docs/` para que el equipo y los agentes trabajen con la fuente original y no con inferencias.
- Los datos de prueba creados durante la validación manual se limpian con `backend/scripts/cleanup-validation.mjs`. El dry-run del 11/11/2026 encontró 5 usuarios (`valida-*`, `escalada-*`, `fase1-*`), 12 pedidos, 13 ítems y 2 diseños. La ejecución real requiere escribir `BORRAR`; no se ejecutó en esta fase.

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

- El carrito vive en el frontend con Zustand y todavía no se persiste entre recargas ni se migra entre versiones del formato.
- El módulo `/cart` del backend fue eliminado: era un esqueleto que no persistía datos. El carrito real se arma en el frontend y se materializa al hacer `POST /checkout`.

## Alcance v1

- El rol `VENDEDOR` existe en el enum `Rol` para cumplir RNF-05, pero no tiene permisos ni pantallas propias.
- No hay recuperación de contraseña ni verificación de email.
- No hay integración con un servicio de email o notificaciones.
- No hay panel de reportes ni exportación de pedidos.

## Deuda técnica conocida

- **Swagger UI no está montado.** Los controladores usan decoradores de `@nestjs/swagger`, pero falta `SwaggerModule` y una ruta de documentación interactiva.
- **No hay tests end-to-end.** El script `npm run test:e2e` existe, pero no hay una suite que recorra catálogo → personalizador → carrito → login → checkout → pedido en admin. La validación de ese flujo es manual.
- **Contenido de muestra en la home.** La página principal todavía tiene productos, precios e imágenes hardcodeados; no todos salen del catálogo real.
- **Andamiaje demo.** Quedan piezas de demostración en el frontend que conviene revisar antes de la entrega (por ejemplo, datos de muestra o stores auxiliares).
- El dashboard del administrador puede mostrar `0` en el primer render por el timing del fetch; al releer muestra los datos reales.
- **Migraciones:** el backend usa `npx prisma migrate dev` para desarrollo y `npx prisma migrate deploy` para desplegar. Cualquier cambio de schema debe venir con su migración versionada. El compose y los Dockerfiles ya no usan `prisma db push`.
- **Dependencias:** `npm audit` reporta 6 vulnerabilidades moderadas en el frontend después de la limpieza. Hay que evaluar `npm audit fix` antes de la entrega.
- **Documentos fuente:** el Plan de Trabajo y el documento de requerimientos no están dentro del repositorio. Hay que copiarlos a `docs/` para que el equipo y los agentes trabajen con la fuente original y no con inferencias.
- Los datos de prueba creados durante la validación manual (usuarios `valida-a-*`, `valida-b-*`, `escalada-*` y el pedido `a38de7e2-2756-4671-b451-2b77b9cca014`) deben limpiarse antes de una demo o entrega. El orden seguro es borrar ítems y pedidos antes que usuarios.

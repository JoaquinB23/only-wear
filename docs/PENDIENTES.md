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

## Diseños personalizados y archivos

- La persistencia de diseños y la subida de imágenes a Cloudinary todavía no están implementadas. El personalizador arma la vista previa en el navegador y el checkout de ítems `PERSONALIZADO` no está integrado de punta a punta.
- `CLOUDINARY_URL` está reservada y no se usa.
- Falta definir el precio de una remera personalizada por talle y el vínculo entre `ItemPedido` y `DisenioPersonalizado`.

## Carrito

- El carrito vive en el frontend con Zustand y todavía no se persiste entre recargas ni se migra entre versiones del formato.
- Los endpoints de `/cart` son esqueletos y no persisten datos.

## Alcance v1

- El rol `VENDEDOR` existe en el enum `Rol` para cumplir RNF-05, pero no tiene permisos ni pantallas propias.
- No hay recuperación de contraseña ni verificación de email.
- No hay integración con un servicio de email o notificaciones.
- No hay panel de reportes ni exportación de pedidos.

## Deuda técnica conocida

- `frontend/src/app/icon.svg` y `frontend/public/icon.svg` conviven y hacen que `/icon.svg` devuelva `500`. Hay que quedarse con uno solo.
- El dashboard del administrador puede mostrar `0` en el primer render por el timing del fetch; al releer muestra los datos reales.
- El backend usa `npx prisma migrate dev` para desarrollo y `npx prisma migrate deploy` para desplegar. Cualquier cambio de schema debe venir con su migración versionada.
- Los datos de prueba creados durante la validación manual (usuarios `valida-a-*`, `valida-b-*`, `escalada-*` y el pedido `a38de7e2-2756-4671-b451-2b77b9cca014`) deben limpiarse antes de una demo o entrega. El orden seguro es borrar ítems y pedidos antes que usuarios.

# Pedidos y pagos

Este documento describe el ciclo de vida de un pedido, la cancelación con devolución de stock y el flujo de pagos con Mercado Pago.

## Estados del pedido

`EstadoPedido` es un enum de Prisma con los valores:

| Estado | Significado | Final |
| --- | --- | --- |
| `PENDIENTE` | El pedido se creó y reservó stock, pero todavía no se pagó. | No |
| `PAGADO` | Mercado Pago confirmó el pago con el monto correcto. | No |
| `EN_PRODUCCION` | El pedido entró en producción. | No |
| `ENVIADO` | El pedido se despachó o se entregó en el día. | No |
| `ENTREGADO` | El pedido llegó al cliente. | Sí |
| `CANCELADO` | El pedido se canceló y el stock de catálogo se devolvió. | Sí |

### Transiciones permitidas

```
PENDIENTE     → PAGADO
PAGADO        → EN_PRODUCCION | ENVIADO
EN_PRODUCCION → ENVIADO
ENVIADO       → ENTREGADO
ENTREGADO     → (final)
CANCELADO     → (final)
```

- `PATCH /orders/:id/status` aplica estas transiciones y rechaza `CANCELADO` con `409`.
- RN-04: un pedido no puede pasar a `ENVIADO` desde `PENDIENTE`. Solo se permite desde `PAGADO` o `EN_PRODUCCION`.
- `POST /orders/:id/cancel` es la única vía para llegar a `CANCELADO`. Solo funciona desde `PENDIENTE`; si el pedido ya se pagó hace falta un reembolso manual (fuera del alcance v1).

## Mails al cliente

`MailService` envía un mail con Resend al recibir el pedido, al acreditarse el pago y en cada cambio de estado desde el panel. Los pedidos en efectivo se avisan al crearse; los de Mercado Pago, cuando existe el primer link de pago. Las cancelaciones no envían mail.

Si el envío falla, el pedido avanza igual. `ultimoMailEstado` guarda el último estado avisado y `POST /orders/:id/mail` permite enviarlo de nuevo.

## Arrepentimiento

El botón de arrepentimiento está al pie de todas las páginas y no pide sesión. Entrega un código en el momento y la solicitud aparece arriba de los pedidos en el panel. No cancela ni reembolsa: el administrador coordina la devolución, reintegra el dinero desde Mercado Pago y marca la solicitud como resuelta. El stock devuelto se ajusta a mano en Productos.

## Cancelación y stock

`POST /orders/:id/cancel` (dueño o administrador):

1. Lee el pedido dentro de una transacción.
2. Verifica pertenencia y que el estado sea `PENDIENTE`.
3. Ejecuta `updateMany` condicionado a `estado = PENDIENTE`. Si otra request canceló primero, no actualiza y devuelve `409`.
4. Restaura el stock de los ítems `CATALOGO` con `restaurarStock` de `backend/src/orders/order-stock.ts`.
5. Si el pedido tenía `mpPreferenceId`, intenta vencer la preferencia en Mercado Pago (best-effort).

`restaurarStock` solo toca ítems `CATALOGO` con `talleProductoId`. Los ítems `PERSONALIZADO` no descuentan stock de catálogo.

La operación es idempotente frente a cancelaciones concurrentes: el `updateMany` condicional garantiza que el stock se devuelva una sola vez.

## Mercado Pago

### Creación de la preferencia

`POST /payments/preference` con `{ "pedidoId": "uuid" }` y JWT:

- Valida que el pedido sea del usuario, que el método de pago sea `MERCADO_PAGO` y que el estado sea `PENDIENTE`.
- Si el pedido ya tenía una preferencia, la vence antes de crear la nueva (reintentos).
- Crea la preferencia con:
  - `external_reference = pedido.id`;
  - `expires: true`;
  - `expiration_date_from = ahora`;
  - `expiration_date_to = ahora + MP_PREFERENCE_TTL_MINUTES` (default `30`, máximo `1440`).
- Guarda `mpPreferenceId` y `mpPreferenceExpiresAt` con un `updateMany` condicionado a `PENDIENTE`. Si el pedido dejó de estar pendiente mientras se creaba la preferencia, la vence y responde `409`.

### Pedido huérfano

Un pedido queda huérfano si `POST /checkout` creó el pedido y reservó stock, pero `POST /payments/preference` no pudo iniciar el pago (falta de token, error de Mercado Pago, etc.).

Decisión: cancelación compensatoria dentro de `crearPreferencia`.

- Se ejecuta una transacción que pasa el pedido de `PENDIENTE` a `CANCELADO` con `updateMany` condicional y llama a `restaurarStock`.
- Si otra request ya cambió el estado, no se restaura stock dos veces.
- La API responde:
  - `503` si falta `MP_ACCESS_TOKEN`;
  - `502` si Mercado Pago falla o no devuelve `preference.id`.
- El mensaje indica que el pedido quedó cancelado y el stock se liberó.

Un pedido huérfano existente se puede limpiar con `POST /orders/:id/cancel`, que usa el mismo helper.

### Webhook

`POST /payments/webhook` no requiere JWT. Acepta el formato de body (`{ type, data: { id } }`) y el de query string (`?topic=payment&id=...`).

- Procesa el aviso y después responde `200`. Las consultas a Mercado Pago tienen un límite de 10 segundos.
- El estado del pago se consulta siempre a Mercado Pago (`Payment.get`); no se confía en el contenido de la notificación.
- Si `MP_WEBHOOK_SECRET` está configurado, se valida el header `x-signature` (HMAC SHA256 sobre `id:{data.id};request-id:{x-request-id};ts:{ts};`). Una firma ausente o inválida responde `401` y no procesa nada.
- Sin `MP_WEBHOOK_SECRET` la validación se omite y queda registrada como pendiente en los logs. **Pendiente**: configurar el secret y probar una notificación real firmada por Mercado Pago.
- Si falla la base o la consulta a Mercado Pago, responde `5xx` para que el aviso se reenvíe. Los avisos sin pago o pedido conocido reciben `200`.

### Conciliación y pedidos abandonados

Al arrancar la API y cada 15 minutos se repasan hasta 50 pedidos `PENDIENTE` de Mercado Pago, del más viejo al más nuevo:

- Un pago aprobado se registra con las mismas reglas del webhook.
- Un pago en proceso, como un cupón sin acreditar, conserva el pedido y el stock.
- Sin pago, el pedido se cancela 24 horas después de vencer el link (o de crearse, si nunca tuvo link) y el stock vuelve al catálogo.
- Si Mercado Pago no responde, el pedido no se toca.

Los pedidos en efectivo no vencen solos. Antes de generar otro link para el mismo pedido se hace la misma búsqueda, y se rechaza con `409` si ya hay un pago aprobado o en proceso.

### Pagos a revisar

`POST /orders/:id/revision-resuelta` (administrador) guarda `revisionResueltaAt` y conserva la nota. Un problema nuevo en el mismo pedido vuelve a mostrar el aviso.

### Sincronización manual

`GET /payments/sync?paymentId=...` requiere JWT y consulta el pago a Mercado Pago. El frontend la usa al volver de Checkout Pro. Solo devuelve pedidos del usuario autenticado.

### Reglas para marcar un pedido como pagado

| Situación | Resultado |
| --- | --- |
| Pago `approved`, monto correcto, pedido `PENDIENTE` | Pasa a `PAGADO` y guarda `mpPaymentId`. |
| Pago `approved`, monto distinto | No cambia el estado; guarda `mpPaymentId` y `revisionPago` para revisión. |
| Pago `approved` sobre pedido `CANCELADO` | No cambia el estado ni toca stock; guarda `mpPaymentId` y `revisionPago` para reembolso manual. |
| Pago `approved` sobre pedido ya pagado | No retrocede; si es otro pago, deja nota de posible duplicado. |
| Misma notificación repetida (mismo `mpPaymentId`) | No-op: no reescribe estado, stock ni `revisionPago`. |
| Pago `rejected` o `pending` | No cambia el estado. La cancelación es explícita. |

Los updates usan `updateMany` con el estado esperado en el `where`, así dos notificaciones simultáneas no aplican el cambio dos veces.

### Códigos de error

| Caso | Código |
| --- | --- |
| Falta `MP_ACCESS_TOKEN` | `503 Service Unavailable` |
| Mercado Pago falla al crear la preferencia o consultar el pago | `502 Bad Gateway` |
| Pago inexistente en Mercado Pago | `404 Not Found` |
| Falta `paymentId` | `400 Bad Request` |
| Pedido de otro usuario | `404 Not Found` |
| Pedido ya no admite pago | `400 Bad Request` |
| El pedido cambió de estado durante la creación de la preferencia | `409 Conflict` |

## Campos agregados al pedido

| Campo | Uso |
| --- | --- |
| `mpPaymentId` | Identificador del pago aprobado. |
| `mpPreferenceId` | Identificador de la última preferencia creada. |
| `mpPreferenceExpiresAt` | Fin de la ventana de la preferencia. |
| `revisionPago` | Nota durable para pagos que requieren revisión o reembolso manual. |
| `revisionResueltaAt` | Fecha en que el administrador marcó esa revisión como atendida. |

## Migraciones

| Migración | Cambio |
| --- | --- |
| `20261101094336_pedido_cancelado` | Agrega `CANCELADO` al enum `EstadoPedido`. |
| `20261101144823_mp_preferencia_revision` | Agrega `mpPreferenceId`, `mpPreferenceExpiresAt` y `revisionPago` a `Pedido`. |
| `20261228190000_revision_pago_resuelta` | Agrega `revisionResueltaAt` a `Pedido`. |
| `20261228220000_ultimo_mail_pedido` | Agrega `ultimoMailEstado` a `Pedido`. |
| `20261229180000_arrepentimientos` | Crea la tabla `Arrepentimiento`. |

Al desplegar en cualquier entorno hay que aplicar las migraciones antes de arrancar la API:

```powershell
Set-Location backend
npx prisma migrate deploy
```

`prisma migrate deploy` no crea migraciones nuevas ni borra datos: solo aplica las pendientes. Para desarrollo local, después de cambiar `schema.prisma`, se usa `npx prisma migrate dev --name <nombre>` y `npx prisma generate`.

## Variables de entorno

| Variable | Uso |
| --- | --- |
| `MP_ACCESS_TOKEN` | Token de Mercado Pago. Sin él, los pagos responden `503`. |
| `MP_PREFERENCE_TTL_MINUTES` | Minutos de validez de la preferencia (`30` por defecto, máximo `1440`). |
| `MP_WEBHOOK_SECRET` | Secreto para validar `x-signature`. Si falta, el webhook no valida la firma (pendiente). |
| `FRONTEND_URL` | Base de las `back_urls` de Checkout Pro. |
| `API_PUBLIC_URL` | URL pública del backend para `notification_url` del webhook. |

## Estado de las pruebas

- Lógica de preferencias, expiración, cancelación compensatoria, webhook, firma `x-signature`, idempotencia, montos y pagos sobre pedidos cancelados: cubierta con Jest y el SDK de Mercado Pago mockeado (`backend/src/payments/payments.service.spec.ts`).
- Normalización de localidad para RN-02/RN-03: cubierta en `backend/src/checkout/checkout.constants.spec.ts`.
- En desarrollo se verificaron el pago sandbox aprobado, el retorno automático y el pedido pagado. El equipo también observó los flujos pendiente y rechazado. Falta documentar el recorrido en el despliegue público y el vencimiento efectivo de la preferencia.

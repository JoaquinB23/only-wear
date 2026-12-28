---
name: pagos-mercadopago
description: Usar al tocar preferencias, webhook, sincronización de pagos o pedidos cancelados con Mercado Pago; describe el flujo real y cómo probarlo sin credenciales.
---

# Pagos con Mercado Pago

## Flujo implementado
1. `POST /checkout` crea el pedido en `PENDIENTE`, descuenta stock y calcula el total en el servidor.
2. `POST /payments/preference` (JWT) recibe `{ pedidoId }` y crea una preferencia de Checkout Pro con:
   - `external_reference = pedido.id`;
   - `expires: true` y vencimiento `MP_PREFERENCE_TTL_MINUTES` (30 por defecto, máximo 1440);
   - `back_urls` a `${FRONTEND_URL}/checkout/resultado`;
   - `notification_url` solo si existe `API_PUBLIC_URL`.
3. Si la preferencia falla o falta `MP_ACCESS_TOKEN`, el pedido huérfano se pasa a `CANCELADO` y se restaura el stock en una transacción. La respuesta es `503` si falta el token y `502` si Mercado Pago falla.
4. Se guardan `mpPreferenceId` y `mpPreferenceExpiresAt` con un `updateMany` condicional; si el pedido dejó de estar `PENDIENTE`, la preferencia recién creada se vence.
5. `POST /payments/webhook` (sin JWT) procesa el aviso y después responde `200`; ante una falla devuelve `5xx` para que Mercado Pago reintente. Cada 15 minutos `ConciliacionService` busca pagos sin aviso y cancela los pedidos sin pago 24 horas después de vencer el link. Acepta body (`type`, `data.id`) o query (`topic`, `data.id`, `id`).
6. `GET /payments/sync?paymentId=...` (JWT) permite sincronizar manualmente al volver del checkout.
7. `frontend/src/app/checkout/resultado/page.tsx` lee `payment_id`/`collection_id` y llama a `syncPayment`.

## Reglas de aceptación del pago
Archivo principal: `backend/src/payments/payments.service.ts`.
- El estado se consulta **siempre** a Mercado Pago con `Payment.get`; no se confía en el body del webhook.
- Solo se marca `PAGADO` si:
  - `status === "approved"`;
  - el monto (`transaction_amount`) coincide con `Pedido.total` (tolerancia `$0.01`);
  - el pedido sigue `PENDIENTE`.
- **Idempotencia:** si `mpPaymentId` ya es el mismo, no se reescribe nada. Los cambios usan `updateMany` condicional.
- **Pedido `CANCELADO` con pago aprobado:** no cambia de estado ni toca stock; guarda `mpPaymentId` y una nota en `revisionPago` para reembolso manual. El webhook igual responde `200`.
- **Monto distinto:** no marca pagado; deja una nota en `revisionPago`.
- **Pago duplicado sobre un pedido ya pagado:** registra la nota en `revisionPago`.
- Cancelar un pedido `PENDIENTE` con preferencia intenta vencerla (`Preference.update`, best-effort). Si Mercado Pago no responde, la cancelación se completa igual; el webhook queda como segunda barrera.
- Un pedido `PENDIENTE` que nunca se paga sigue reservando stock hasta que el cliente o un admin lo cancele. No hay job de expiración en v1.

## Firma del webhook
- Si `MP_WEBHOOK_SECRET` está configurado, se valida el header `x-signature`.
- Manifest oficial: `id:{data.id};request-id:{x-request-id};ts:{ts};` + HMAC SHA256.
- Firma ausente o inválida → `401`.
- Si falta `MP_WEBHOOK_SECRET`, la validación se omite y se loguea un aviso una sola vez. Es una deuda pendiente, no un comportamiento definitivo.

## Variables
- `MP_ACCESS_TOKEN`: obligatorio para crear preferencias y consultar pagos.
- `MP_WEBHOOK_SECRET`: obligatorio para validar firmas en producción.
- `MP_PREFERENCE_TTL_MINUTES`: ventana de la preferencia.
- `FRONTEND_URL`: base de las `back_urls`.
- `API_PUBLIC_URL`: URL pública del backend para recibir el webhook.
- `NEXT_PUBLIC_API_URL`: base que usa el frontend.

No hardcodees tokens ni los pongas en `.env.example` con valores reales.

## Cómo probar sin credenciales
- Suite real: `backend/src/payments/payments.service.spec.ts` mockea el SDK con `jest.unstable_mockModule('mercadopago')`.
```powershell
Set-Location backend
npm test -- payments
```
- Cubre preferencia, vencimiento, huérfanos, firma, idempotencia, monto distinto y pedido cancelado.
- No inventes un `MP_ACCESS_TOKEN` ni llames a la API real para “probar”. Sin credenciales, el flujo correcto es mocks + revisión de logs.
- Antes de la entrega falta probar contra el sandbox real: redirect a Checkout Pro, vencimiento efectivo, webhook con URL pública y estados `pending`, `in_process` y `rejected`. Está listado en `docs/presentacion/guias/PENDIENTES.md`.

## Errores esperados
- `400`: el pedido no es de Mercado Pago o ya no admite pago.
- `404`: pedido o pago inexistente.
- `409`: el pedido cambió de estado mientras se iniciaba el pago.
- `502`: falla de Mercado Pago al crear o consultar.
- `503`: falta `MP_ACCESS_TOKEN`.

---
name: reglas-de-negocio
description: Usar antes de tocar checkout, precios, entregas, estados de pedido o zona de cobertura; resume RN-01 a RN-04, transiciones, precios y el estado de las HU.
---

# Reglas de negocio de Only Wear

## Fuente de verdad
El plan y los requerimientos originales están enlazados en docs/README.md. El 21/11/2026 se acordó un único precio para la remera lisa personalizada.

## RN-01 · Precio por talle
- Catálogo: cada `TalleProducto` tiene `precio` y `stock` propios (`backend/prisma/schema.prisma`).
- Personalizado: `PrecioPersonalizado` es la tabla histórica por `Talle` (`S`, `M`, `L`, `XL`, `XXL`).
- **El servidor es la única fuente de verdad del precio.**
  - `POST /disenios` lee `PrecioRemeraLisa` y guarda un snapshot en `DisenioPersonalizado.precio`.
  - `POST /checkout` vuelve a leer `PrecioPersonalizado` para los ítems `PERSONALIZADO` y `TalleProducto.precio` para los `CATALOGO`.
  - El cliente nunca envía el precio. No agregues un precio confiado desde el frontend.
- Si falta el precio fijo de la remera lisa, el checkout y `POST /disenios` responden `400`.

## Zona de venta
Desde el 28/12/2026 toda compra exige una localidad dentro de la zona de cobertura, sin importar el método de pago ni el tipo de entrega. El backend responde `400` fuera de la zona.

Desde el 29/12/2026 el teléfono de contacto, con código de área, también es obligatorio en toda compra.

## RN-02 · Efectivo
El pago `EFECTIVO` solo se acepta con `tipoEntrega = ENCUENTRO_LOCAL` y localidad dentro de la zona de cobertura. Si no, el backend responde `400`.

## RN-03 · Envío en el día
`tipoEntrega = ENVIO_EN_EL_DIA` solo se acepta dentro de la zona de cobertura y exige `direccion` no vacía. El backend responde `400` si falta cualquiera de las dos.

## Zona de cobertura compartida
- Archivo único: `shared/zona-cobertura.json` (`{ "nombre": "...", "localidades": [...] }`).
- Hoy contiene solo `resistencia`. Sumar Barranqueras, Fontana o Puerto Vilelas es una decisión del dueño; no lo cambies por iniciativa propia.
- Backend: `backend/src/checkout/checkout.constants.ts` normaliza (trim, espacios repetidos, minúsculas y tildes) y lee el archivo. En Compose se monta en `/shared` y se apunta con `ZONA_COBERTURA_FILE`.
- Frontend: `frontend/src/lib/checkout-rules.ts` usa la copia generada desde `shared/` por `frontend/scripts/sync-shared.mjs`. No edites la copia a mano.
- `frontend/src/app/checkout/page.tsx` avisa antes de enviar, pero el backend vuelve a validar.

## Estados y transiciones
Enum `EstadoPedido`: `PENDIENTE`, `PAGADO`, `EN_PRODUCCION`, `ENVIADO`, `ENTREGADO`, `CANCELADO`.

```
PENDIENTE     → PAGADO
PAGADO        → EN_PRODUCCION | ENVIADO
EN_PRODUCCION → ENVIADO
ENVIADO       → ENTREGADO
ENTREGADO     → (final)
CANCELADO     → (final)
```

- La tabla real está en `backend/src/orders/orders.service.ts` (`allowedTransitions`).
- RN-04: `PENDIENTE → ENVIADO` no se permite; solo desde `PAGADO` o `EN_PRODUCCION`. Hay un chequeo explícito además de la tabla.
- `PATCH /orders/:id/status` es solo para administrador y rechaza `CANCELADO` con `409`.
- `POST /orders/:id/cancel` cancela **solo desde `PENDIENTE`**, en una transacción, y devuelve el stock de los ítems `CATALOGO`. Los ítems `PERSONALIZADO` no mueven stock.
- `CANCELADO` no se puede alcanzar por `PATCH`; no agregues esa transición.
- Los cambios usan `updateMany` condicional para no pisar cambios concurrentes. Mantené ese patrón.
- Un pedido cancelado con preferencia de Mercado Pago intenta vencerla (best-effort); el webhook sigue siendo la segunda barrera.

## Precios y pedidos
- `Pedido.total` se calcula en el servidor sumando `precioUnitario × cantidad` con `Prisma.Decimal`.
- `ItemPedido.precioUnitario` es el precio cobrado al crear el pedido.
- El CHECK `ItemPedido_tipo_referencia_check` exige exactamente una referencia según `tipo`: `CATALOGO` → `talleProductoId`; `PERSONALIZADO` → `disenioPersonalizadoId`.
- El stock de catálogo se descuenta con un `updateMany` condicional dentro de la transacción del checkout; si no alcanza, responde `400`.

## HU y criterios de aceptación disponibles
Las únicas HU citadas en el repo son:
- **HU1** · catálogo en menos de 2 s: medido en `docs/presentacion/guias/rendimiento.md` (mediana API 4,2 ms; pantalla 323–401 ms en caliente).
- **HU3** · superposición del diseño en menos de 1 s: 20,9–21,3 ms al aparecer y 6,6–9,9 ms al escalar.
- **HU4** · escala del personalizador entre 50 % y 150 %: DTO `CreateDisenioDto` y `frontend/src/lib/personalizer-scale.ts`.
- **HU7** · pedidos del cliente en `GET /orders/mine`.

No hay lista completa de HU ni criterios de aceptación en el repo. Si necesitás una HU que no aparece acá, pedí el documento fuente; no la deduzcas.

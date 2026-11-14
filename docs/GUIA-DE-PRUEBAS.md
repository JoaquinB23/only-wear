# Guía de pruebas manuales

Reemplaza a las pruebas e2e con Playwright previstas en el [Plan de Trabajo](PLAN-DE-TRABAJO.md). Tiene tres capas:

1. **Tests unitarios** (Jest en backend, Vitest en frontend).
2. **Smoke test HTTP** (`scripts/smoke.mjs`): recorre la API con tres actores (sin token, cliente y administrador) y verifica permisos, IDOR, validaciones, concurrencia y el flujo de un pedido en efectivo.
3. **Recorrido manual en el navegador**: los casos de abajo, uno por historia de usuario.

Al final hay una planilla para registrar cada corrida. Para la entrega, adjuntar la última corrida completa.

## 1. Preparación

1. Levantar el proyecto con Docker Compose (ver [README](../README.md#ejecutar-en-local-con-docker-compose)). Si el backend se reinicia con `P3005`, ver *Problemas frecuentes* en el README.
2. Completar en `.env` `ADMIN_EMAIL` y `ADMIN_PASSWORD` con una contraseña propia.
3. Cargar el administrador, los precios del personalizador y el catálogo de demostración:

   ```powershell
   docker compose exec backend npm run db:seed
   docker compose exec backend npm run db:seed:demo
   ```

4. Comprobar que responden <http://localhost:3001/catalog> (JSON con productos) y <http://localhost:3002>.

Los usuarios de prueba deben tener el formato `valida-*@onlywear.local`, para que `npm run cleanup:validation` (desde `backend/`) los pueda borrar al terminar.

## 2. Pruebas automáticas

| Comando | Dónde | Resultado esperado |
|---|---|---|
| `npm test` | `backend/` | Todas las suites aprobadas |
| `npm test` | `frontend/` | Todos los tests aprobados |
| `npx tsc --noEmit` | `frontend/` | Sin errores |
| `$env:SMOKE_ENV_FILE=".env"; node scripts/smoke.mjs` | raíz | `"failure":0` en la línea `SMOKE_RESULT_JSON` |

El smoke test crea usuarios, productos y pedidos en la base que esté configurada. No correrlo contra producción.

Con `MP_ACCESS_TOKEN` vacío, el caso *IDOR sincronizar pago* queda como **NO VERIFICADO**: es esperable y se resuelve al configurar el sandbox (sección 4).

## 3. Recorrido manual en el navegador

Usar dos navegadores, o una ventana normal y una privada: uno como **cliente** y otro como **administrador**. Repetir los casos marcados con 📱 con el modo responsive de las herramientas de desarrollo, a 375 px de ancho (RNF-01).

### Cliente

| ID | HU | Pasos | Resultado esperado |
|---|---|---|---|
| C-01 📱 | HU1 | Abrir `/catalogo`. | Se ven los productos visibles con imagen, precio y talles. La página carga en menos de 2 s. |
| C-02 | HU1 | Entrar a un producto y cambiar de talle. | Cambian el precio y el stock del talle elegido. Los talles sin stock no se pueden elegir. |
| C-03 | HU6 | Ir a **Ingresar** → **Crear cuenta**. Probar con una contraseña de 7 caracteres y después con una válida. | Con 7 caracteres muestra error. Con una válida crea la cuenta e inicia sesión. |
| C-04 | HU6 | Registrarse otra vez con el mismo email. | Avisa que el email ya está registrado. |
| C-05 | HU8 | En la ficha del producto, elegir talle y tocar **Agregar al carrito**. | El contador del carrito sube y el ítem aparece en el carrito con su talle y precio. |
| C-06 📱 | HU3 | Abrir `/personalizador` y subir un PNG o JPG de menos de 5 MB. | La imagen aparece sobre la remera en menos de 1 s. |
| C-07 | HU3 | Subir un archivo de más de 5 MB, o un `.txt` renombrado a `.png`. | Se rechaza con un mensaje de error. No se agrega nada al carrito. |
| C-08 📱 | HU4 | Arrastrar el diseño y usar los botones de agrandar y achicar. Tocar **Centrar diseño**. | El diseño se mueve y se escala entre 50 % y 150 %, sin pasar esos límites. **Centrar diseño** lo vuelve al centro al 100 %. |
| C-09 | HU5 | Cambiar entre talles S y XXL. | El precio se actualiza sin recargar la página y coincide con `/admin/personalizador`. |
| C-10 | HU4/HU8 | Tocar **Agregar diseño al carrito**. | Muestra “Diseño guardado y agregado al carrito”. En el carrito se ve la vista previa con la posición y escala elegidas. |
| C-11 | HU8 | Recargar la página y cerrar y abrir el navegador. | El carrito conserva los ítems de catálogo y personalizados. |
| C-12 | HU10 | Ir al checkout, elegir **Efectivo (encuentro local)** con localidad Resistencia y confirmar. | Se ve **Pedido confirmado**, el carrito se vacía y el stock del talle de catálogo baja en 1. |
| C-13 | HU10 | Repetir el checkout en efectivo con otra localidad (por ejemplo, Corrientes). | No permite confirmar y explica que el efectivo solo está disponible en Resistencia. |
| C-14 | RF-13 | Elegir **Envío en el día** con una dirección dentro y otra fuera de Resistencia. | Dentro de la zona lo acepta; fuera, lo rechaza. |
| C-15 📱 | HU7 | Abrir **Mis pedidos**. | Aparecen los pedidos del más nuevo al más viejo, con estado, artículos e importe total. |
| C-16 | HU7 | Tocar **Cancelar pedido** en un pedido PENDIENTE. | Pasa a CANCELADO y el stock vuelve. En un pedido que ya no está PENDIENTE, el botón no aparece. |
| C-17 | Seguridad | Con la sesión del cliente, abrir `/admin`. | No muestra el panel: redirige o avisa que no tiene permisos. |

### Administrador

| ID | HU | Pasos | Resultado esperado |
|---|---|---|---|
| A-01 | HU2 | Ingresar con `ADMIN_EMAIL` y abrir `/admin/productos` → **Nuevo producto**. Cargar nombre, precio por talle y stock. | El producto aparece en `/catalogo` sin reiniciar nada, en máximo 3 pasos. |
| A-02 | HU2 | Editar el precio de un talle y ocultar un producto. | El catálogo público muestra el precio nuevo y deja de mostrar el producto oculto. |
| A-03 | RF-02/HU5 | En `/admin/personalizador`, cambiar el precio del talle M. | El personalizador muestra el precio nuevo para M al recargar. |
| A-04 📱 | HU12 | En `/admin/pedidos`, usar el filtro por estado. | La lista se filtra sin recargar la página. Si no hay pedidos en ese estado, lo dice. |
| A-05 | HU11 | Sobre el pedido de C-12 (PENDIENTE), intentar pasarlo directo a ENVIADO. | Se rechaza: solo puede pasar a ENVIADO desde PAGADO o EN_PRODUCCION. |
| A-06 | HU11 | Avanzar el pedido PAGADO → EN_PRODUCCION → ENVIADO → ENTREGADO. | Cada cambio se guarda. En **Mis pedidos** del cliente se ve el estado nuevo al recargar. |
| A-07 | RF-17 | Revisar el resumen de `/admin`. | Los totales coinciden con los pedidos y productos cargados (ver *Observaciones abiertas*). |

## 4. Mercado Pago sandbox (HU9)

Requiere una cuenta de desarrollador de Mercado Pago con usuarios de prueba y una URL pública para la API (el despliegue o un túnel). El flujo completo está en [PEDIDOS-Y-PAGOS.md](PEDIDOS-Y-PAGOS.md).

1. Configurar `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET` y `API_PUBLIC_URL` en `.env` y reiniciar el backend.
2. Como cliente, hacer un checkout con **Mercado Pago (Checkout Pro)**. Debe redirigir a Mercado Pago.
3. Pagar con una tarjeta de prueba aprobada. Al volver a `/checkout/resultado`, el pedido debe quedar PAGADO sin intervención del administrador.
4. Repetir con una tarjeta rechazada y con una pendiente. El pedido no debe quedar PAGADO.
5. Volver a correr el smoke test: el caso *IDOR sincronizar pago* debe dejar de figurar como NO VERIFICADO.

## 5. Observaciones abiertas

Detectadas durante la corrida del 14/11/2026. Hay que resolverlas o justificarlas antes de la entrega.

- La ficha de producto dice **“Envíos a todo el país”**, pero las reglas RN-02/RN-03 limitan efectivo y envío en el día a Resistencia. Hay que corregir el texto o confirmar el alcance con el cliente.
- El resumen de `/admin` puede mostrar `0` en el primer render (ver [PENDIENTES.md](PENDIENTES.md)).
- Mercado Pago y Cloudinary siguen sin probarse con cuentas reales.

## 6. Registro de corridas

Copiar esta tabla por cada corrida. Estados posibles: OK, FALLA (con detalle o link al Issue) y NO VERIFICADO (con motivo).

| Fecha | Commit | Quién | Entorno | Unitarias | Smoke (ok/falla/no verif.) | Casos manuales con falla |
|---|---|---|---|---|---|---|
| 14/11/2026 | `ec1e844` + esta rama | Fabián | Docker Compose local | Backend 118/118, frontend 25/25 | 88 / 0 / 1 | Recorrido de navegador pendiente |

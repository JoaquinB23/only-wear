---
name: frontend-next
description: Usar al agregar o modificar pantallas, componentes, stores o tests en frontend/; sigue los patrones reales de Next.js, useAuth, carrito y estilos del repo.
---

# Frontend Next.js

## Rutas y estructura
App Router en `frontend/src/app/`:
- `/` → `page.tsx`
- `/catalogo` y `/catalogo/[id]`
- `/personalizador`
- `/checkout` y `/checkout/resultado`
- `/mis-pedidos`
- `/login`
- `/admin`, `/admin/productos`, `/admin/pedidos`, `/admin/personalizador`

`layout.tsx` es client, envuelve todo con `AuthProvider` y `SiteFrame`, e importa `./only-wear.css`. La mayoría de las pantallas usan `"use client"` porque hacen fetch, estado o usan el carrito.

## Llamadas a la API
- Usá siempre `apiService` de `@/services/api`. No hagas `fetch` suelto en las páginas.
- El token JWT se guarda en `localStorage` bajo `onlywear_token` con `getToken`, `setToken` y `clearToken`.
- `ApiError` trae `status` y `message`; para mensajes usá `errorMessage` de `@/lib/api-errors`.
- La URL base sale de `NEXT_PUBLIC_API_URL`, con fallback `http://localhost:3001`.
- Si una llamada devuelve `401`, `useAuth` limpia el token; no borres la sesión por un error de red.

## Autenticación y guard de admin
- `useAuth` (`frontend/src/hooks/useAuth.tsx`) expone `user`, `isAuthenticated`, `isLoading`, `refresh` y `logout`.
- Para una pantalla de admin, envolvé el contenido con `<AdminShell>` (`frontend/src/components/admin-shell.tsx`). El shell:
  - redirige a `/login?next=<ruta>` si no hay usuario;
  - redirige a `/login?motivo=permisos` si el rol no es `ADMINISTRADOR`;
  - muestra estados de verificación y acceso restringido.
- En páginas propias del cliente, repetí el patrón de `mis-pedidos/page.tsx`: esperar `isAuthLoading`, redirigir a `/login?next=...` si no hay usuario y no consultar la API antes.

## Carrito
- Store: `frontend/src/store/cart-store.ts` (Zustand + `persist`, `version: 1`).
- Ítems de catálogo: `addItem({ kind: "CATALOGO", talleProductoId, ... })`.
- Diseños: `addCustomDesign({ disenioPersonalizadoId, design, ... })`.
- El carrito se revalida al cargar en `SiteCart` con `revalidateCart` (`frontend/src/lib/cart-revalidation.ts`). Si la red falla, se conserva.
- Se vacía solo al confirmar el checkout, no al cerrar sesión.
- No agregues persistencia de `isOpen`; es estado de UI.

## Estados obligatorios
Toda pantalla que consulta la API debe cubrir:
1. **Carga:** texto o spinner con clase `ow-spin`; por ejemplo “Cargando prendas del catálogo...” o un bloque con `LoaderCircle`.
2. **Error:** mensaje claro, causa útil y botón “Reintentar” que vuelva a llamar a la carga.
3. **Vacío:** mensaje y acción para volver al catálogo o limpiar filtros.

Seguí los ejemplos de `catalogo/page.tsx`, `catalogo/[id]/page.tsx`, `mis-pedidos/page.tsx` y `admin/pedidos/page.tsx`.

## Datos y textos
- No agregues datos hardcodeados, `demo`, `mock` ni stores falsos. La home y el catálogo usan `GET /catalog`.
- Excepción existente: `defaultPrices` en `personalizador/page.tsx` es solo una referencia visual si falla la API; el precio cobrado siempre viene del servidor. No la uses para cobrar ni la presentes como dato real.
- Los textos de UI están en español rioplatense. Mantené ese registro.
- No inventes productos, precios, localidades ni contenido del dueño.

## Estilos y accesibilidad
- El sistema principal es `frontend/src/app/only-wear.css` con clases `ow-*`. Tailwind está configurado (`tailwind.config.ts`, `postcss.config.mjs`), pero las pantallas actuales se estilan con `ow-*`; seguí ese patrón.
- Formularios: `<label htmlFor>`, mensajes de error visibles, `type` correcto, `disabled` durante el envío.
- Botones: `type="button"` cuando no envían formulario, `aria-label` cuando solo tienen ícono, `aria-pressed` para selección.
- Diálogos: `role="dialog"`, `aria-modal`, `aria-labelledby` y cierre con Escape (ver `site-cart.tsx`).
- Imágenes: `alt` descriptivo. Hoy se usa `<img>` y ESLint emite warnings; para la entrega hay que migrar a `next/image`.

## Tests
- Vitest + jsdom; configuración en `frontend/vitest.config.mts`.
- Archivos en `frontend/tests/*.test.ts`; alias `@` → `frontend/src`.
- Se testean funciones puras y stores: `cart-store.test.ts`, `cart-revalidation.test.ts`, `personalizer-scale.test.ts`.
- Comandos, desde `frontend/`:
```powershell
npm test
npm run test:watch
npm run lint
npm run build
```
- `predev` y `prebuild` ejecutan `node scripts/sync-shared.mjs`, que copia `shared/zona-cobertura.json`. No edites `src/lib/zona-cobertura.json` a mano.
- **Detené el dev server antes de `npm run build`**; si no, el `.next` de desarrollo puede romperse. Reiniciá el dev server después.

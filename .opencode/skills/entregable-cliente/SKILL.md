---
name: entregable-cliente
description: Usar en la fase de pulido y entrega al cliente; checklist de contenido real, UX, accesibilidad, imágenes, metadatos, credenciales y despliegue seguro.
---

# Entregable al cliente

## 1. Sin restos de desarrollo
- Buscar y eliminar `demo`, `mock`, `sample`, `lorem`, datos ficticios y stores falsos en `frontend/src` y `backend/src`.
- No dejar textos internos, TODOs visibles ni botones que no hagan nada.
- Revisar que todas las pantallas consuman la API real. La home y el catálogo ya usan `GET /catalog`.
- Única excepción conocida: `defaultPrices` del personalizador es un fallback visual si falla la API; nunca debe usarse para cobrar.

## 2. Estados y formularios
- Toda pantalla con fetch debe tener carga, error con “Reintentar” y vacío con acción.
- Formularios: validación visible, mensajes claros en español rioplatense, `disabled` durante el envío y sin doble submit.
- Confirmaciones destructivas con `window.confirm` o un diálogo equivalente (hoy se usa en cancelar pedido).
- Errores del backend (`400`, `401`, `403`, `404`, `409`, `502`, `503`) deben mostrarse comprensibles, no como “HTTP 500”.

## 3. Responsive y accesibilidad
- Probar en móvil, tablet y escritorio. Revisar header, menú móvil, carrito, checkout, personalizador y admin.
- Contraste suficiente, foco visible, navegación con teclado y cierre de diálogos con Escape.
- `alt` en imágenes, `aria-label` en botones de ícono, `aria-pressed` en selectores, `label` asociado a cada campo.
- Revisar zoom al 200 % y que no haya scroll horizontal.

## 4. Imágenes
- Hoy se usa `<img>` y ESLint emite warnings. Migrar a `next/image` en home, catálogo, detalle, carrito y admin.
- Usar `sizes`, `width`/`height` o `fill`, y `priority` solo en la imagen principal above-the-fold.
- Optimizar fotos reales: formatos WebP/AVIF, tamaño razonable y nombres descriptivos.
- Confirmar que las imágenes locales de `frontend/public/img/` son las definitivas del dueño.
- Cloudinary: probar con cuenta real y definir limpieza de imágenes huérfanas. Sin `CLOUDINARY_URL` se usa `backend/uploads`, que no es persistente en un contenedor recreado.

## 5. Textos y contenido real
- Español rioplatense consistente (voseo, “elegí”, “tenés”, “podés”).
- Revisar precios, nombres de productos, talles, stock y fotos con el dueño.
- Revisar la zona de cobertura en `shared/zona-cobertura.json`; hoy solo incluye Resistencia.
- Hay una posible inconsistencia de contenido: la home menciona “BUENOS AIRES” y el footer dice “RESISTENCIA, CHACO, ARGENTINA”. Confirmar con el dueño cuál es la correcta.
- No inventar historia, redes, dirección, horarios ni políticas de envío/devolución.

## 6. Metadatos, 404 y errores
- **Falta metadata global:** `frontend/src/app/layout.tsx` es client, así que no puede exportar `metadata`. Mover el layout a server o agregar metadata por página con `title`, `description`, `openGraph` y `lang="es"`.
- **Faltan `app/not-found.tsx` y `app/error.tsx`.** Hoy solo hay un 404 inline en `/catalogo/[id]`. Agregar páginas globales con navegación de vuelta.
- Definir favicon e imagen Open Graph reales.
- Revisar que las rutas inexistentes no muestren la pantalla por defecto de Next.

## 7. Credenciales y cuentas
- `.env` no se versiona. Solo `.env.example` con placeholders.
- Producción necesita: `DATABASE_URL`, `JWT_SECRET` largo y único, `CORS_ORIGINS`, `NEXT_PUBLIC_API_URL`, `FRONTEND_URL`, `API_PUBLIC_URL` con HTTPS, `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `CLOUDINARY_URL` y `ADMIN_*`.
- **Cuenta del dueño distinta del seed:** registrar el email real del dueño desde `/login`, luego correr `npm run db:seed` con `ADMIN_EMAIL` apuntando a ese email. El seed promueve al usuario existente y conserva su contraseña. No entregar las credenciales de ejemplo del seed.
- Borrar o deshabilitar usuarios de prueba y ejecutar la limpieza con OK explícito.
- No mostrar tokens, contraseñas ni claves en logs, capturas o reportes.

## 8. Despliegue
- HTTPS obligatorio; el Compose local usa HTTP y no configura TLS.
- Backend de producción: `npm run build` y `npm run start:prod` (el Compose de desarrollo usa `start:dev`).
- Frontend de producción: imagen multi-stage de `docker/frontend.Dockerfile` o `npm run build` + `npm run start`.
- Ejecutar `npx prisma migrate deploy` al desplegar; nunca `db push` ni `migrate reset`.
- Configurar el webhook de Mercado Pago con `API_PUBLIC_URL` público y HTTPS.
- Verificar persistencia de `backend/uploads` o usar Cloudinary.
- Hacer backup de la base antes de la puesta en producción y probar el restore.
- Tener a mano el procedimiento de rollback y una persona responsable.

## 9. Cierre
- Repetir el recorrido manual completo de `verificacion-y-reporte`.
- Repetir HU1/HU3 contra el build de producción y con throttling; los números actuales son de desarrollo.
- Reportar qué se probó, qué no, credenciales configuradas (sin mostrarlas) y pendientes.
- **Detenerse a esperar OK antes de desplegar o borrar datos.**

# Plan de Trabajo — TFI Only Wear

Transcripción del Plan de Trabajo presentado el 14/09/2026 (Tecnicatura Universitaria en Programación, UTN Facultad Regional Resistencia). El original firmado es el PDF *Plan de Trabajo TFI - Only Wear.pdf*; si hay diferencias, manda el PDF. Se omiten los DNI de los integrantes.

La última sección, **Trazabilidad con la implementación**, no forma parte del plan: se agregó para seguir el avance contra lo comprometido.

## Datos generales

| Integrante | Legajo UTN | Módulo a desarrollar |
|---|---|---|
| Santiago Pibernus | 30735 | Catálogo, panel de administración y gestión de pedidos |
| Fabián Trangoni | 29326 | Personalizador de remeras (mockup 2D) |
| Joaquín Bordon | 30358 | Autenticación, carrito, checkout e integración de pagos |

- **Título:** Only Wear — Plataforma de e-commerce y personalización de indumentaria.
- **Lugar de realización:** Only Wear, emprendimiento de indumentaria (venta de remeras en ferias y remeras a pedido), Resistencia, Chaco.
- **Tutor de la empresa:** Santiago Barbona, responsable y titular.
- **Duración total:** 285 horas (95 h por alumno).

## Organización

Only Wear comercializa remeras en dos modalidades: remeras ya confeccionadas que se venden en ferias, y remeras a pedido a partir de diseños que envía el cliente. No tiene presencia digital ni canal de venta online, y los pedidos a medida se coordinan de forma informal.

## Problema y solución

**Problema.** Las ventas se gestionan de forma manual y presencial. El catálogo de feria no se difunde fuera del punto de venta, y los pedidos personalizados se coordinan por mensajería (fotos y medidas por chat), sin un sistema que centralice catálogo, pedidos, pagos y seguimiento. Eso limita el alcance comercial y genera errores de comunicación en los pedidos a medida.

**Solución.** Una plataforma de e-commerce web responsive que centralice las dos modalidades. Incluye un personalizador visual (mockup 2D) para diseñar la remera antes de comprar, un carrito con pago por Mercado Pago o en efectivo con encuentro local, y un panel de administración para el catálogo, los precios por talle y el estado de los pedidos.

## Objetivo general

Desarrollar una aplicación web responsive (móvil y escritorio) que exhiba el catálogo de Only Wear, ofrezca una herramienta de personalización de remeras, procese compras mediante un carrito con múltiples métodos de pago y le dé al administrador control sobre el catálogo y el estado de los pedidos.

## Requerimientos

| ID | Requerimiento |
|---|---|
| RF-01/03 | Mostrar y administrar (alta, edición, ocultamiento) el catálogo de remeras de feria, con talles, precio y stock. |
| RF-02 | Precio configurable de forma independiente por talle para cada diseño. |
| RF-04/05 | Subir una imagen propia, superponerla sobre una remera lisa (mockup) y reposicionarla/escalarla. |
| RF-06/07 | Seleccionar talle con precio actualizado dinámicamente y agregar el diseño personalizado al carrito. |
| RF-08/09 | Registro e inicio de sesión del cliente; historial y estado de pedidos desde su cuenta. |
| RF-10/11/12/13 | Carrito con productos de catálogo y personalizados; pago con Mercado Pago; pago en efectivo con encuentro local en Resistencia; envío en el día dentro de la zona de cobertura. |
| RF-14/15 | Estados de pedido (pagado → en producción → enviado → entregado), actualizables por el administrador. |
| RF-16/17 | Panel de administración para controlar la visibilidad del catálogo y listar/filtrar pedidos por estado. |
| RNF-01 a RNF-05 | Webapp responsive; HTTPS y no almacenamiento de datos de tarjeta; contraseñas con hash; previsualización del personalizador con tiempo de respuesta aceptable; modelo de datos preparado para sumar el rol “vendedor” sin rediseño. |

## Tecnologías

| Área | Tecnología | Función |
|---|---|---|
| Backend | Node.js + NestJS (TypeScript) | API REST, lógica de negocio, autenticación JWT, webhooks de Mercado Pago |
| Frontend | Next.js (React) + Tailwind CSS | Catálogo, personalizador, checkout y panel de administración |
| Base de datos | PostgreSQL + Prisma ORM | Productos, talles, precios, usuarios y pedidos |
| Maquetación | Tailwind CSS | Estilos responsive y sistema de diseño |
| Gestión | GitHub | Control de versiones, repositorio e incidencias (Issues) |
| Gestión | Jira | Backlog, sprints y tablero Kanban |
| Otras | Fabric.js, SDK de Mercado Pago (Checkout Pro), Cloudinary, Zustand, Vitest, Playwright | Personalizador 2D, pagos online, imágenes, estado del carrito, testing unitario y e2e |

**Arquitectura.** Cliente y administrador acceden por HTTPS al frontend Next.js. El frontend consume la API NestJS por REST/JSON. La API persiste en PostgreSQL vía Prisma, sube imágenes a Cloudinary, crea preferencias en Mercado Pago Checkout Pro y recibe su webhook de confirmación de pago.

## Etapas

| Etapa | Tareas | Horas | Resultado esperado | Santiago | Joaquín | Fabián |
|---|---|---|---|---|---|---|
| 1. Relevamiento y análisis | Relevar el problema; definir alcance v1 y extensiones; redactar RF y RNF; definir actores y reglas de negocio; validar con el cliente | 20 | Documento de requerimientos aprobado | 7 | 7 | 6 |
| 2. Diseño | Arquitectura; diagrama entidad-relación; wireframes (catálogo, personalizador, checkout, admin); modelo de precios por talle y reglas de negocio; stack | 30 | Arquitectura, modelo de datos y wireframes aprobados | 10 | 10 | 10 |
| 3. Programación (6 sprints) | Repositorio, entorno y despliegue continuo; autenticación; catálogo y admin; personalizador; carrito, checkout y Mercado Pago; estados de pedido y filtros | 170 | Aplicación funcional que cubre todos los RF | 57 | 57 | 56 |
| 4. Testing e integración | Unitarias de backend (Vitest); e2e del flujo de compra (Playwright); integración con Mercado Pago sandbox; bugfixing; responsividad | 35 | Aplicación probada y estabilizada | 12 | 12 | 11 |
| 5. Despliegue y documentación | Backend en Railway/Fly.io y frontend en Vercel; variables y credenciales de producción de Mercado Pago; manual de usuario y documentación técnica; presentación final; bitácora/tablero Kanban | 30 | Sistema en producción y documentación completa | 10 | 10 | 10 |

## Backlog

| ID | Historia de usuario | Prioridad | Tareas | Criterio de aceptación |
|---|---|---|---|---|
| HU1 | Como cliente quiero ver el catálogo de remeras de feria con talles y precios para elegir qué comprar. | Alta | Modelar catálogo; endpoint GET /productos; vista de catálogo | Muestra diseño, talles, precio y stock; carga en menos de 2 s |
| HU2 | Como administrador quiero dar de alta, editar y ocultar diseños del catálogo. | Alta | CRUD de productos; UI en el panel; validar precio por talle | Alta, edición u ocultamiento en máximo 3 pasos, reflejado en el catálogo público en tiempo real |
| HU3 | Como cliente quiero subir una imagen y verla superpuesta sobre una remera lisa. | Alta | Integrar Fabric.js; endpoint de subida a Cloudinary; renderizar el mockup 2D | Superposición visible en menos de 1 s tras cargar la imagen |
| HU4 | Como cliente quiero reposicionar y escalar mi imagen sobre la remera. | Alta | Arrastre; escala 50 %–150 %; persistir posición y escala | Posición y escala se guardan al agregar el diseño al carrito |
| HU5 | Como cliente quiero elegir el talle de mi remera personalizada y ver el precio actualizado. | Media | Selector de talle; precio en tiempo real | El precio cambia sin recargar la página |
| HU6 | Como cliente quiero registrarme e iniciar sesión. | Alta | Registro y login; hash de contraseñas; JWT | Email único validado y contraseña de mínimo 8 caracteres |
| HU7 | Como cliente quiero ver el historial y estado de mis pedidos. | Media | Endpoint de historial; vista “Mis pedidos” | Pedidos del más reciente al más viejo, con estado visible |
| HU8 | Como cliente quiero agregar productos de catálogo y diseños personalizados a un carrito. | Alta | Store de carrito (Zustand); persistencia entre sesiones | El carrito refleja ítems de catálogo y a medida |
| HU9 | Como cliente quiero pagar con Mercado Pago. | Alta | Checkout Pro; webhook de confirmación | El pedido pasa a “pagado” automáticamente tras el webhook |
| HU10 | Como cliente quiero pagar en efectivo con encuentro local en Resistencia. | Media | Validar zona de cobertura; mostrar la opción en el checkout | La opción de efectivo solo aparece dentro de la zona de cobertura |
| HU11 | Como administrador quiero actualizar el estado de un pedido. | Alta | Endpoint de cambio de estado; validar transiciones (RN-04) | No se puede pasar a “enviado” sin estar antes “pagado” o “en producción” |
| HU12 | Como administrador quiero ver y filtrar pedidos por estado. | Media | Endpoint con filtro; dropdown en el panel | El filtro se aplica sin recargar la página |

## Plan de sprints

1. Repositorio, entorno, arquitectura y modelo de datos (base técnica, sin HU).
2. HU6, HU7: autenticación y cuentas.
3. HU1, HU2: catálogo y panel de administración.
4. HU3, HU4, HU5: personalizador (mockup 2D).
5. HU8, HU9, HU10: carrito, checkout y pagos.
6. HU11, HU12: estados de pedido, filtros del panel y testing final de integración.

El Gantt del plan prevé 11 semanas: una por etapa de análisis y diseño, una por sprint, dos de testing y una de despliegue. La ruta crítica es Etapa 1 → 2 → 3 → 4 → 5.

## Gestión del proyecto

- **Jira:** tablero Kanban con columnas To Do / In Progress / In Review / Done. Un tablero por integrante y uno general. En la presentación final hay que mostrar la bitácora de la evolución.
- **GitHub:** mostrar el repositorio, el registro de versiones y el registro de incidencias. Convenciones: ramas por funcionalidad (`feature/nombre-modulo`), versionado SemVer (`v0.1.0`, `v0.2.0`, …) y Issues con etiquetas `bug`, `feature` y `documentación`.

## Áreas de conocimiento

| Asignatura | Temas | Tarea |
|---|---|---|
| Bases de Datos I y II | Modelo entidad-relación, normalización, SQL, ORM | Modelo de datos de productos, talles, precios, usuarios y pedidos |
| Programación III | Cliente-servidor, APIs REST, control de acceso | Backend y API REST |
| Metodología II | Scrum, historias de usuario, sprints, requerimientos | Relevamiento, backlog y planificación |
| Metodologías y Herramientas de Gestión | Jira, Kanban, gestión ágil | Seguimiento en Jira/GitHub |

Conocimientos nuevos a investigar: NestJS, Prisma ORM, Next.js (App Router), Fabric.js y la API de Mercado Pago (Checkout Pro), con su documentación oficial como bibliografía.

---

## Trazabilidad con la implementación

Estado al 14/11/2026 sobre `main`. Evidencia: tests unitarios (backend 118/118, frontend 25/25) y `scripts/smoke.mjs` contra la API local (88 OK, 0 fallas, 1 no verificado por falta de credenciales de Mercado Pago). El detalle de cómo repetirlo está en [GUIA-DE-PRUEBAS.md](GUIA-DE-PRUEBAS.md).

| HU | Estado | Evidencia / observación |
|---|---|---|
| HU1 | Hecho | `GET /catalog`; `/catalogo` y `/catalogo/[id]`. Tiempos en [rendimiento.md](rendimiento.md). |
| HU2 | Hecho | CRUD y visibilidad con JWT + rol administrador; `/admin/productos`. |
| HU3 | Hecho, con desvío | Subida por `POST /uploads` (Cloudinary si `CLOUDINARY_URL` está configurada; si no, almacenamiento local). El mockup usa SVG + Pointer Events en lugar de Fabric.js. Falta probar con una cuenta real de Cloudinary. |
| HU4 | Hecho | Arrastre y escala 50 %–150 %; posición y escala se guardan en `DisenioPersonalizado`. |
| HU5 | Hecho | Precio por talle desde `GET /personalizador/precios`; editable en `/admin/personalizador`. Faltan los precios reales del cliente. |
| HU6 | Hecho | Registro/login con bcrypt y JWT; email único y mínimo 8 caracteres. |
| HU7 | Hecho | `GET /orders/mine` y `/mis-pedidos`. |
| HU8 | Hecho | Store Zustand persistido en `localStorage` con revalidación contra la API. |
| HU9 | Implementado, sin probar en real | Preferencia, webhook y sincronización con tests mockeados. Falta el sandbox con credenciales y una URL pública para el webhook. |
| HU10 | Hecho | Efectivo solo con encuentro local en Resistencia; se rechaza fuera de zona en frontend y backend. |
| HU11 | Hecho | Transiciones validadas; PENDIENTE → ENVIADO devuelve 409. |
| HU12 | Hecho | `GET /orders?estado=…`; filtro en `/admin/pedidos`. |

### Desvíos respecto del plan

| Plan | Implementación | Motivo a explicar en la defensa |
|---|---|---|
| Fabric.js para el personalizador | SVG + Pointer Events | A completar por el equipo. |
| Vitest para pruebas unitarias de backend | Jest en backend; Vitest en frontend | Jest es el runner que trae NestJS por defecto. |
| Playwright para e2e | Smoke test HTTP (`scripts/smoke.mjs`) + guía de pruebas manuales | Decisión del equipo por tiempos de entrega. |
| Despliegue en Railway/Fly.io y Vercel con HTTPS | Solo Docker Compose local | Pendiente. |
| Jira (tablero por integrante + general), Issues con etiquetas y tags SemVer | No hay Issues ni tags de versión en GitHub | Pendiente. |

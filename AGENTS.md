# AGENTS.md · Only Wear

Only Wear es una tienda web de remeras de catálogo y personalizadas. Monorepo con frontend Next.js 15 (`frontend/`), API NestJS 12 (`backend/`), PostgreSQL 16 + Prisma 7 y un archivo compartido de zona de cobertura (`shared/`). El proyecto está en la rama `integracion/front-propio`; las skills viven en `.opencode/skills/`.

## Skills disponibles
- `onlywear-contexto`: empezá acá para entender el proyecto, levantarlo y ver en qué fase quedó.
- `reglas-de-negocio`: usala antes de tocar precios, checkout, entregas, estados o zona de cobertura (RN-01 a RN-04).
- `git-y-entrega`: usala antes de commitear, crear ramas, preparar un PR o hacer una operación riesgosa.
- `prisma-migraciones`: usala al cambiar el schema, crear/aplicar migraciones o agregar FKs y CHECKs.
- `backend-nest`: usala para agregar módulos, endpoints, DTOs, guards o tests en `backend/`.
- `frontend-next`: usala para agregar pantallas, componentes, stores o tests en `frontend/`.
- `pagos-mercadopago`: usala al tocar preferencias, webhook, sincronización o pedidos cancelados con pago.
- `verificacion-y-reporte`: usala al cerrar una tarea o fase; define checklist y formato de reporte.
- `limpieza-y-datos-de-prueba`: usala antes de crear datos de prueba, cancelar pedidos o ejecutar la limpieza.
- `entregable-cliente`: usala en el pulido final y la entrega (contenido, accesibilidad, metadatos, credenciales, deploy).

## Reglas absolutas
- **No hacer `git push` sin mi OK explícito.**
- **No hacer `git push --force` ni `--force-with-lease`.**
- **No hacer `git reset --hard`.**
- **No ejecutar `npx prisma migrate reset` ni borrar la base/volumen sin mi OK.**
- **No borrar datos, archivos, ramas ni usuarios sin listarlos primero y esperar mi OK.**
- No commitear `.env`, tokens, contraseñas ni credenciales reales. Solo `.env.example` con placeholders.
- No inventar funcionalidades, alcance v1, HU, RF/RNF ni criterios de aceptación.
- Consultar el Plan de Trabajo y los requerimientos técnicos enlazados en docs/README.md antes de atribuir compromisos al equipo.
- No afirmar que algo funciona sin haber corrido el build, los tests o el recorrido correspondiente.
- Mantener el español rioplatense en textos de UI, mensajes de error y documentación.
- Ante una decisión de negocio (zona de cobertura, precios, contenido del dueño), preguntar; no decidir por iniciativa propia.

## Regla de cierre de fase
**Al terminar cada fase, actualizá la sección “Estado actual” de la skill `onlywear-contexto`** con la fecha, lo hecho, los commits y lo que queda pendiente. Después reportá y detenete a esperar OK.

## Documentación de referencia
- `README.md`: stack, comandos, API y variables.
- `docs/presentacion/guias/PEDIDOS-Y-PAGOS.md`: estados, cancelación y Mercado Pago.
- `docs/presentacion/guias/PENDIENTES.md`: alcance no cubierto, deuda técnica y documentación pendiente.
- `docs/presentacion/guias/rendimiento.md`: mediciones reales de HU1 y HU3.
- `docs/presentacion/antecedentes/auditoria-estado.md`: corte histórico del 7/11/2026; puede estar desactualizado.

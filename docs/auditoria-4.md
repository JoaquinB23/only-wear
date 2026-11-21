# Auditoría 4 · Preparación de la entrega final

**Corte del 21/11/2026.** Copia local en `main`, HEAD `ab8ac4d`. La rama indicada en AGENTS.md es histórica para este checkout. El contexto aportado está en disco y todavía no está versionado. La referencia de alcance es [CONTEXTO-PROYECTO.MD](CONTEXTO-PROYECTO.MD), especialmente §§4–6 y 15–18. El equipo incorporó después del primer relevamiento el plan aprobado y los requerimientos técnicos. La matriz incluye también criterios adicionales del contexto. El documento técnico enumera RF-01 a RF-17, RNF-01 a RNF-05 y RN-01 a RN-04. RNF-06 a RNF-08 y RN-05 a RN-09 pertenecen al contexto ampliado.

## Dictamen

La tienda tiene implementación para los seis sprints. La entrega sigue abierta porque falta demostrar que una tercera persona puede instalarla, comprar, cobrar y gestionar el pedido, y porque varios entregables académicos todavía carecen de archivo o enlace. El mayor riesgo de calendario es descubrir al final que el webhook público o el entorno de demostración fallan. Conviene abrir ambos frentes el primer día.

## Qué cambió desde las auditorías

- El corte del 7/11 sirve como bitácora histórica. Sus faltantes de guards, precios personalizados y migraciones ya tienen implementación. La [segunda auditoría](auditoria-2.md) localiza el código y diferencia las pruebas unitarias de las HTTP.
- La [tercera auditoría](auditoria-3.md) llegó a construir imágenes. Docker falló antes de completar migraciones, seeds y salud HTTP. Entre su referencia `8241601` y el HEAD actual, el diff se limita al runner, dos auditorías y la skill de contexto.
- Hoy se comprobó la sintaxis de `scripts/smoke.mjs` mediante `node --check`. `docker compose ps` falló porque falta el pipe `dockerDesktopLinuxEngine`. Ambos paquetes carecen de `node_modules`. No se repitieron suites, builds, lint ni compras. Último resultado documentado el 12/11: backend 118/118, frontend 25/25, builds y lint aprobados. La compra en efectivo con cancelación del 11/11 es antecedente de un recorrido puntual.
- Hay cinco migraciones SQL, schema Prisma, seed de administrador/precios y seed DEMO. Compose ejecuta migraciones y arranca ambos servicios en desarrollo. El placeholder de contraseña de administrador debe reemplazarse antes del seed. Swagger está montado fuera de producción en `backend/src/main.ts`; la deuda que figura en PENDIENTES sobre montarlo quedó vieja.

Verificación posterior en la PC nueva (21/11): npm ci completado en raíz, backend y frontend. Docker Engine 29.9.3 accesible, sin contenedores activos. Prisma Client generado, build y lint aprobados en ambos paquetes, Jest 118/118 y Vitest 25/25. El postinstall opcional prisma skills sync informó comando desconocido. El lint del frontend conserva avisos por imágenes. Pendientes tras configurar el .env: arranque de Compose, migraciones, seeds y compra de prueba. Entrega confirmada para el 30/11/2026.

## Matriz de aceptación contra el contexto

| Sprint y requisitos | Evidencia en el repo | Qué falta para cerrar |
|---|---|---|
| 1 · Base, RNF-03/05/07/08 | bcrypt, enum VENDEDOR, validación de secreto, Compose, cinco migraciones y seeds | Un compañero sigue solo el README desde un clon limpio. Registrar commit, migraciones, segundo seed sin duplicados, login admin y rechazo de secreto débil en producción. El rol futuro ya está modelado. |
| 2 · HU6–7, RF-08/09 | Login, JWT y Mis pedidos. En `frontend/src/services/api.ts` una respuesta fallida lanza ApiError sin tratamiento central del 401 | Resolver expiración de sesión en rutas protegidas. Probar registro, recarga, logout y acceso al historial propio con imagen, orden y estado. |
| 3 · HU1–2, RF-01/02/03 y 16 | Catálogo, detalle y admin de productos. El detalle permite elegir talle y agregar una unidad. El control de cantidad está en el carrito | Agregar selector de cantidad en el detalle según RF-01, o documentar aceptación explícita del flujo actual. Cronometrar catálogo y registrar alta, edición y ocultamiento en hasta tres pasos, con efecto público y stock cero deshabilitado. |
| 4 · HU3–5, RF-04–07 y 16 | Personalizador, uploads, diseños, precios por talle y pantalla admin. Mediciones locales de superposición de 20,9–21,3 ms | Probar en móvil táctil y escritorio. Guardar posición, escala y talle, variar precio sin recargar y recuperar diseño e imagen desde el pedido. Validar que la imagen persista tras redesplegar. |
| 5 · HU8/10, RF-10/12/13 | Carrito Zustand y checkout mixto. Zona común y cálculos de servidor | Compra mixta en efectivo en Resistencia, envío con dirección, rechazo fuera de zona y revalidación de precio/stock. Registrar stock inicial, reservado y devuelto por cancelación. |
| 5 · HU9, RF-11 y RNF-02 | Preferencia, retorno, webhook, sincronización y pruebas con SDK simulado | En HTTPS y con cuentas de prueba, completar Checkout Pro, guardar ID de pedido y evento firmado sin secretos. Confirmar PAGADO una sola vez para aprobación y ausencia de avance para pendiente/rechazo. Verificar vencimiento y que el webhook actualice aun sin regreso del navegador. |
| 6 · HU11–12, RF-14/15/17 | Estados y detalle admin muestran imagen, X/Y y escala. En `frontend/src/app/admin/pedidos/page.tsx` se llama a getPedidos() y se filtra el array local | Conectar el filtro al parámetro estado que ya soporta la API, según §11. Verificar sin recargar, rechazar transición inválida, avanzar hasta ENTREGADO y contrastar con Mis pedidos. |
| Transversal · RNF-01/04/06 | UI responsive, guards, pruebas unitarias y runner HTTP. HU1 en desarrollo dio 323–401 ms en caliente y 1278 ms en frío | Comprobar carga/error/vacío por pantalla, móvil de gama media y rendimiento en build final. Registrar matriz de permisos en entorno de prueba. La URL pública de una imagen local no acredita propiedad del archivo; documentar esa limitación de §12 por separado del acceso privado a pedidos y diseños. |

**Reglas de negocio.** Para RN-01/05/09, registrar precio por talle antes y después de una edición y conservar intacto el pedido anterior. Para RN-02/03/08, usar el mismo juego de localidades en interfaz y API, incluyendo acentos y mayúsculas. Para RN-04/06/07, conservar evidencia del estado anterior, transición y stock final, incluida concurrencia con PostgreSQL. Son criterios para el acta de prueba. El alcance comercial de la zona requiere confirmación del dueño.

## Carpeta de entrega y gestión

| Entregable del §16 | Evidencia disponible | Acción |
|---|---|---|
| Plan, requerimientos, propuesta al cliente | Plan aprobado (DOCX/PDF), requerimientos técnicos (DOCX/PDF), propuesta al cliente e idea inicial | Conservar originales y distinguir los compromisos presentados de las precisiones posteriores del contexto. |
| MER/ERD, modelo relacional y diccionario | PDF de diseño, pp. 2–5, con modelo, diagrama y diccionario | Conciliar nombres y restricciones con Prisma. Por ejemplo, el diagrama usa passwordHash y el schema usa password. Revisar precios por talle y referencias de ItemPedido. |
| Wireframes, arquitectura, Gantt y PERT | Diez pantallas de baja fidelidad en el PDF de diseño (pp. 6–11), Gantt y PERT en el plan (p. 6), esquema textual en el contexto | Conservar los diseños históricos y anotar diferencias de ruta y flujo frente a la demo. Validar el diagrama de arquitectura final. |
| Guía de despliegue, manual cliente/admin y guía de pruebas | README, pedidos/pagos, rendimiento, pendientes y recorrido interno | Crear docs/despliegue.md con variables y pasos comprobados. Capturar cada flujo en el build final. Numerar casos con RF/RN, precondición, esperado, observado y evidencia. |
| Jira, Issues HU1–12, versiones y bitácora | Historial Git y auditorías. Única etiqueta Git local observada: archivo/personalizador. Auditoría 2 informó cero Issues en ese momento | Pedir enlaces a los cuatro tableros, Issues y releases. Estado remoto actual sin verificar. Enlazar trabajo real y fechar la versión final según acuerde el equipo. |
| Presentación y aceptación | Sin presentación identificada en el checkout | Armar defensa con problema del cliente, decisiones, compra completa, resultados y límites. Ensayar con otra persona y guardar capturas de respaldo. |

## Cronograma hasta la entrega del 30/11

Entrega confirmada por el equipo para el 30/11/2026. El material recuperado permite actualizar el MER y los wireframes existentes. Las 285 h corresponden al plan original completo. El reparto siguiente aprovecha las responsabilidades originales sin presuponer horas disponibles.

| Fecha | Trabajo en paralelo | Evidencia de salida |
|---|---|---|
| 21–22/11 | Joaquín prepara entorno HTTPS y cuentas sandbox. Santiago contrasta el plan y los requisitos recuperados, reúne tableros y contenido comercial. Fabián reproduce la instalación en otra máquina y compara el PDF de diseño con la interfaz actual. | API y tienda accesibles, base de prueba identificada, inventario de documentos con responsables. Si falla Docker, usar la alternativa Node + PostgreSQL del README para seguir con pagos y registrar el bloqueo de Compose. |
| 23–25/11 | Joaquín valida cobro y sesión vencida. Santiago cierra cantidad, filtro y recorrido de efectivo. Fabián verifica móvil, persistencia de imágenes y mediciones; empieza manual con capturas. | Un pedido de cada medio trazable entre cliente y admin, evidencia de webhook, lista corta de fallas con responsable. |
| 26–27/11 | Corregir fallas de compra y permisos. Repetir instalación y verificaciones completas en base aislada. En paralelo cerrar modelos, planificación, guía de despliegue y casos manuales. | Registro por requisito y por commit, seis comandos de build/lint/test con salida, resultados HTTP y paquete académico revisable. |
| 28–29/11 | Un compañero sigue la guía desde cero. Dueño revisa catálogo, cobertura y entrega. Equipo ensaya defensa cronometrada. | Validación reproducible, manual y diapositivas alineados con la versión ensayada. |
| 30/11 | Reservar margen para correcciones bloqueantes y repetir solo recorridos afectados más la compra completa. | Versión identificada, enlaces y evidencia accesibles, limitaciones conocidas informadas al tutor. |

**Decisiones que necesitamos del equipo.** Formato exacto de entrega, ubicación de los documentos y tableros externos, quién configura las cuentas sandbox/Cloudinary y el entorno HTTPS, y confirmación del dueño sobre zona, precios, stock, imágenes y contenido publicable. Compartir enlaces o confirmar la configuración de variables por canal privado. La etapa 4 del plan aprobado incluye Playwright para el flujo de compra y menciona Vitest para backend. El repo usa Jest en backend y Vitest en frontend. Incorporar el recorrido Playwright o acordar y registrar una revisión del plan. La etapa 3 incluye despliegue continuo y la etapa 5 prevé producción; falta evidencia de ambos. RN-01 del documento técnico menciona precio por diseño y talle, mientras PrecioPersonalizado tiene un valor global por talle. Confirmar la interpretación con el dueño antes de cambiar datos o código. En cuanto al alcance, 3D, logística nacional, recuperación de contraseña y panel de vendedor están fuera de v1 según el contexto.

Verificación de arranque del 21/11 tras incorporar el entorno local: Docker Compose construyó las imágenes, PostgreSQL quedó saludable, Prisma confirmó las cinco migraciones al día y las rutas raíz de API y tienda respondieron HTTP 200. El frontend de Compose requiere NODE_ENV=development para instalar las dependencias de next dev. Pendientes de verificación: seeds, compra mixta y pagos sandbox.

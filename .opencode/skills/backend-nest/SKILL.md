---
name: backend-nest
description: Usar al agregar o modificar módulos, endpoints, DTOs, guards o tests en backend/; sigue el patrón real de NestJS del repo.
---

# Backend NestJS

## Estructura de un módulo
Cada recurso vive en `backend/src/<recurso>/`:
- `<recurso>.module.ts`
- `<recurso>.controller.ts`
- `<recurso>.service.ts`
- `dto/` con `class-validator`
- `<recurso>.service.spec.ts`, `<recurso>.controller.spec.ts` o `dto/*.spec.ts`

Ejemplos reales: `catalog`, `orders`, `payments`, `checkout`, `disenios`, `personalizador`, `uploads`.
Registrá el módulo en `backend/src/app.module.ts` (`imports`). Si el módulo necesita `PrismaService`, importá `PrismaModule`.

## Controller
Patrón real:
```ts
@ApiTags('recurso')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('recurso')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class RecursoController {
  constructor(private readonly service: RecursoService) {}
}
```
- Rutas de administrador: `@UseGuards(JwtAuthGuard, RolesGuard)` + `@Roles(Rol.ADMINISTRADOR)`; `RolesGuard` va en `providers`.
- `GET /orders/mine` y `POST /checkout` usan `JwtAuthGuard`; `POST /payments/webhook` es público y usa `@HttpCode(200)`.
- Usá `ParseUUIDPipe`/`ParseEnumPipe` cuando corresponda; la validación global existe en `main.ts`, pero mantené el `ValidationPipe` del módulo.

## Service
- Inyectá `PrismaService` por constructor.
- Errores en español con la excepción HTTP correcta:
  - `400 BadRequestException`: datos o regla de negocio inválidos.
  - `401 UnauthorizedException`: credenciales o firma inválida.
  - `403 ForbiddenException`: el usuario no es dueño ni administrador.
  - `404 NotFoundException`: recurso inexistente.
  - `409 ConflictException`: transición inválida, estado concurrente o recurso duplicado.
  - `502 BadGatewayException`: falla de un proveedor externo.
  - `503 ServiceUnavailableException`: falta configuración (por ejemplo `MP_ACCESS_TOKEN`).
- Usá transacciones (`this.prisma.$transaction`) cuando varias escrituras deban ser todo o nada.
- Para concurrencia usá `updateMany` con `where` condicional y verificá `count`; no `update` ciego.
- Precios y stock se calculan/validan en el servidor. No confíes en montos del cliente.
- Devolvé entidades de Prisma o DTOs explícitos; no armes respuestas con datos sensibles (`password`).

## DTOs
- Decoradores de `class-validator`: `@IsString`, `@IsEmail`, `@MinLength`, `@IsEnum`, `@IsInt`, `@Min`, `@IsNumber({ maxDecimalPlaces: 2 })`, `@IsUUID`, `@ValidateNested`, `@ArrayMinSize`.
- `@Type(() => Number)` o `@Type(() => Dto)` de `class-transformer` cuando haga falta convertir.
- Para actualizaciones parciales: `PartialType` de `@nestjs/mapped-types`.
- `@ValidateIf` se usa en `ItemCheckoutDto` para exigir `talleProductoId` o `disenioPersonalizadoId` según `tipo`.
- Mensajes de validación claros y en español rioplatense.

## Documentación
- Decoradores usados: `@ApiTags` y `@ApiBearerAuth` de `@nestjs/swagger`.
- **No hay Swagger UI montada** (no hay `SwaggerModule` ni `DocumentBuilder`). No prometas `/api` ni una UI interactiva.
- Comentá decisiones no obvias con `//`, como hacen `payments.service.ts` y `orders.service.ts`.

## Tests Jest
- Archivos `*.spec.ts` junto al código; Jest corre con ESM y `ts-jest`.
- Patrón real: crear un objeto `prisma` con `jest.fn()` por método, instanciar el servicio directamente y castear:
```ts
const prisma = { producto: { findMany: jest.fn() } };
const service = new CatalogService(prisma as unknown as PrismaService);
```
- `jest.resetAllMocks()` en `beforeEach`.
- Para transacciones, mockear `$transaction` ejecutando el callback.
- Para SDKs externos, usar `jest.unstable_mockModule` y `await import(...)` (ver `payments.service.spec.ts`).
- Comandos, desde `backend/`:
```powershell
npm test
npm test -- payments
npm run test:cov
npm run lint
npm run build
```
- `npm run test:e2e` apunta a `test/jest-e2e.json`, pero no hay suite E2E completa.

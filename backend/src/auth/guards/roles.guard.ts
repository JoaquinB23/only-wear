import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Rol } from '@prisma/client';
import { ROLES_KEY } from '../../common/decorators/roles.decorator';
import type { AuthenticatedRequest } from '../interfaces/authenticated-request.interface';

/**
 * Compara el rol que viene en el JWT contra los roles declarados con @Roles().
 * Debe ejecutarse después de JwtAuthGuard: si no hay usuario, ese guard ya
 * respondió 401 antes de llegar acá.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Rol[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles?.length) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const role = request.user?.rol;

    if (!role || !requiredRoles.includes(role)) {
      throw new ForbiddenException(
        'No tenés permisos para acceder a este recurso.',
      );
    }

    return true;
  }
}

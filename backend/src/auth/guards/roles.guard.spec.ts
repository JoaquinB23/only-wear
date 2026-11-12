import { ForbiddenException } from '@nestjs/common';
import { jest } from '@jest/globals';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { Rol } from '@prisma/client';
import { ROLES_KEY } from '../../common/decorators/roles.decorator';
import { RolesGuard } from './roles.guard';

function contextWithUser(user?: { userId: string; email: string; rol: Rol }) {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  const reflector = { getAllAndOverride: jest.fn() };
  let guard: RolesGuard;

  beforeEach(() => {
    jest.resetAllMocks();
    guard = new RolesGuard(reflector as unknown as Reflector);
  });

  it('deja pasar rutas sin @Roles', () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);

    expect(guard.canActivate(contextWithUser())).toBe(true);
  });

  it('permite al administrador', () => {
    reflector.getAllAndOverride.mockReturnValue([Rol.ADMINISTRADOR]);

    expect(
      guard.canActivate(
        contextWithUser({
          userId: 'admin-id',
          email: 'admin@onlywear.local',
          rol: Rol.ADMINISTRADOR,
        }),
      ),
    ).toBe(true);
    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(ROLES_KEY, [
      expect.anything(),
      expect.anything(),
    ]);
  });

  it('rechaza a un cliente en una ruta de administrador', () => {
    reflector.getAllAndOverride.mockReturnValue([Rol.ADMINISTRADOR]);

    expect(() =>
      guard.canActivate(
        contextWithUser({
          userId: 'client-id',
          email: 'cliente@onlywear.local',
          rol: Rol.CLIENTE,
        }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('rechaza cuando falta el usuario (JwtAuthGuard ya respondió 401)', () => {
    reflector.getAllAndOverride.mockReturnValue([Rol.ADMINISTRADOR]);

    expect(() => guard.canActivate(contextWithUser())).toThrow(
      ForbiddenException,
    );
  });
});

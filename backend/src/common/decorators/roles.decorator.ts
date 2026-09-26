import { SetMetadata } from '@nestjs/common';
import { Rol } from '@prisma/client';

export const ROLES_KEY = 'roles';

// TODO(auth): Register a JWT roles guard that reads this metadata when auth is implemented.
export const Roles = (...roles: Rol[]) => SetMetadata(ROLES_KEY, roles);

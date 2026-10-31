import type { Rol } from '@prisma/client';

/** Usuario que Passport adjunta al request después de validar el JWT. */
export interface AuthenticatedUser {
  userId: string;
  email: string;
  rol: Rol;
}

export interface AuthenticatedRequest {
  user: AuthenticatedUser;
}

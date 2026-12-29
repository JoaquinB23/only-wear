import {
  applyDecorators,
  type CanActivate,
  type ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

const LIMITE_KEY = 'limite';
const MAX_CLAVES = 10_000;

interface Regla {
  cantidad: number;
  ventanaMs: number;
}

// En memoria: alcanza con una sola instancia de la API y se reinicia con ella.
const contadores = new Map<string, { usados: number; vence: number }>();

/**
 * Cuenta por usuario si hay sesión; si no, por IP. Cuando el pedido trae un
 * email se suma a la clave, para que varias personas detrás de una misma IP
 * (redes móviles) no se bloqueen entre sí al ingresar.
 */
function identificar(req: Request & { user?: { userId: string } }): string {
  if (req.user) return req.user.userId;

  // Railway escribe X-Real-IP en su borde. Fuera de Railway lo podría inventar el cliente.
  const real = process.env.RAILWAY_PROJECT_ID ? req.headers['x-real-ip'] : undefined;
  const ip = (typeof real === 'string' && real) || req.ip || 'desconocida';
  const email = (req.body as { email?: unknown } | undefined)?.email;
  return typeof email === 'string' ? `${ip}|${email.trim().toLowerCase().slice(0, 254)}` : ip;
}

@Injectable()
export class LimiteGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const regla = this.reflector.get<Regla | undefined>(LIMITE_KEY, context.getHandler());
    if (!regla) return true;

    const ahora = Date.now();
    const ruta = `${context.getClass().name}.${context.getHandler().name}`;
    const clave = `${ruta}:${identificar(context.switchToHttp().getRequest())}`;
    const actual = contadores.get(clave);

    if (!actual || actual.vence <= ahora) {
      this.hacerLugar(ahora);
      contadores.set(clave, { usados: 1, vence: ahora + regla.ventanaMs });
      return true;
    }
    if (actual.usados >= regla.cantidad) {
      throw new HttpException(
        'Hiciste demasiados intentos. Esperá unos minutos y probá de nuevo.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    actual.usados += 1;
    return true;
  }

  /** Evita que la memoria crezca sin tope: borra lo vencido y, si no alcanza, lo más viejo. */
  private hacerLugar(ahora: number): void {
    if (contadores.size < MAX_CLAVES) return;
    for (const [clave, { vence }] of contadores) if (vence <= ahora) contadores.delete(clave);
    for (const clave of contadores.keys()) {
      if (contadores.size < MAX_CLAVES) break;
      contadores.delete(clave);
    }
  }
}

/** Va por encima de `@UseGuards(JwtAuthGuard)`, así ya conoce al usuario. */
export function Limite(cantidad: number, minutos: number) {
  return applyDecorators(
    SetMetadata(LIMITE_KEY, { cantidad, ventanaMs: minutos * 60_000 } satisfies Regla),
    UseGuards(LimiteGuard),
  );
}

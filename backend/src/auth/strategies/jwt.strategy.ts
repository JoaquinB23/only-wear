import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly prisma: PrismaService) {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('Falta definir JWT_SECRET en el .env');
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  /** Consulta la cuenta para usar el rol actual y rechazar sesiones previas a un cambio de contraseña. */
  async validate(payload: { sub: string; iat: number }) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, rol: true, sesionesDesde: true },
    });
    if (!usuario || (usuario.sesionesDesde && payload.iat * 1000 < usuario.sesionesDesde.getTime())) {
      throw new UnauthorizedException('Tu sesión ya no es válida. Volvé a ingresar.');
    }
    return { userId: usuario.id, email: usuario.email, rol: usuario.rol };
  }
}

import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Rol, type Usuario } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { MailService } from '../mail/mail.service';
import type { AvisoCuenta } from '../mail/plantilla-cuenta';
import { PrismaService } from '../prisma/prisma.service';
import type { RestablecerDto } from './dto/cuenta.dto';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

interface UsuarioToken {
  id: string;
  email: string;
  nombre: string | null;
  rol: Rol;
}

type UsuarioCuenta = Pick<Usuario, 'id' | 'email' | 'nombre' | 'password'>;

const ESPERA_ENTRE_MAILS_MS = 60_000;
const ENLACE_INVALIDO = 'El enlace venció o ya no es válido. Pedí uno nuevo.';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly mail: MailService,
  ) {}

  async register(dto: RegisterDto) {
    const existente = await this.prisma.usuario.findUnique({ where: { email: dto.email } });
    if (existente) {
      throw new ConflictException('Ya existe un usuario con ese email');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const usuario = await this.prisma.usuario.create({
      data: {
        email: dto.email,
        password: passwordHash,
        nombre: dto.nombre,
      },
    });

    if (this.mail.configurado) this.enviarEnSegundoPlano('verificar', usuario);

    return this.generarToken(usuario);
  }

  async login(dto: LoginDto) {
    const usuario = await this.prisma.usuario.findUnique({ where: { email: dto.email } });
    if (!usuario) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    const passwordValida = await bcrypt.compare(dto.password, usuario.password);
    if (!passwordValida) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    return this.generarToken(usuario);
  }

  /** Datos frescos del usuario autenticado (incluye el rol actual). */
  async me(userId: string) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: userId },
      select: { id: true, email: true, nombre: true, rol: true, emailVerificadoAt: true },
    });

    if (!usuario) {
      throw new UnauthorizedException('Usuario no encontrado');
    }

    const { emailVerificadoAt, ...datos } = usuario;
    return { ...datos, debeVerificarEmail: this.mail.configurado && !emailVerificadoAt };
  }

  /** Reenvía el enlace de verificación al usuario autenticado. */
  async reenviarVerificacion(userId: string) {
    const usuario = await this.prisma.usuario.findUnique({ where: { id: userId } });
    if (!usuario) throw new UnauthorizedException('Usuario no encontrado');
    if (usuario.emailVerificadoAt) return { enviado: false };

    if (!(await this.enviarEnlace('verificar', usuario))) {
      throw new HttpException(
        'Te enviamos un mail hace instantes. Esperá un minuto antes de pedir otro.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return { enviado: true };
  }

  async verificar(token: string) {
    const { sub, email } = this.leerToken(token, this.secreto('verificar'));

    const { count } = await this.prisma.usuario.updateMany({
      where: { id: sub, email, emailVerificadoAt: null },
      data: { emailVerificadoAt: new Date() },
    });
    // Abrir el enlace dos veces no es un error.
    if (count === 0 && !(await this.prisma.usuario.findUnique({ where: { id: sub, email } }))) {
      throw new BadRequestException(ENLACE_INVALIDO);
    }
    return { verificado: true };
  }

  /** Responde igual exista o no la cuenta, para no revelar quién está registrado. */
  async recuperar(email: string) {
    if (!this.mail.configurado) {
      throw new ServiceUnavailableException('El envío de mails todavía no está configurado.');
    }
    const usuario = await this.prisma.usuario.findUnique({ where: { email } });
    if (usuario) this.enviarEnSegundoPlano('recuperar', usuario);
    return { recibido: true };
  }

  async restablecer({ token, password }: RestablecerDto) {
    // El secreto depende de la contraseña actual, así que primero se busca la cuenta.
    const sub = (this.jwtService.decode(token) as { sub?: unknown } | null)?.sub;
    const usuario =
      typeof sub === 'string'
        ? await this.prisma.usuario.findUnique({ where: { id: sub } })
        : null;
    if (!usuario) throw new BadRequestException(ENLACE_INVALIDO);
    this.leerToken(token, this.secreto('recuperar', usuario.password));

    const ahora = new Date();
    const { count } = await this.prisma.usuario.updateMany({
      where: { id: usuario.id, password: usuario.password },
      data: {
        password: await bcrypt.hash(password, 10),
        // El enlace llegó a su casilla: también prueba que el correo es suyo.
        emailVerificadoAt: usuario.emailVerificadoAt ?? ahora,
        // El `iat` de los JWT viene en segundos enteros.
        sesionesDesde: new Date(Math.floor(ahora.getTime() / 1000) * 1000),
      },
    });
    if (count === 0) throw new BadRequestException(ENLACE_INVALIDO);

    return this.generarToken(usuario);
  }

  private enviarEnSegundoPlano(aviso: AvisoCuenta, usuario: UsuarioCuenta): void {
    this.enviarEnlace(aviso, usuario).catch((error: Error) =>
      this.logger.warn(`Usuario ${usuario.id} sin mail para ${aviso}: ${error.message}`),
    );
  }

  /** Devuelve false si a esa cuenta se le mandó un mail hace menos de un minuto. */
  private async enviarEnlace(aviso: AvisoCuenta, usuario: UsuarioCuenta): Promise<boolean> {
    const ahora = new Date();
    const { count } = await this.prisma.usuario.updateMany({
      where: {
        id: usuario.id,
        OR: [
          { ultimoMailCuentaAt: null },
          { ultimoMailCuentaAt: { lt: new Date(ahora.getTime() - ESPERA_ENTRE_MAILS_MS) } },
        ],
      },
      data: { ultimoMailCuentaAt: ahora },
    });
    if (count === 0) return false;

    const token = this.jwtService.sign(
      { sub: usuario.id, email: usuario.email },
      aviso === 'verificar'
        ? { secret: this.secreto('verificar'), expiresIn: '48h' }
        : { secret: this.secreto('recuperar', usuario.password), expiresIn: '1h' },
    );
    try {
      await this.mail.enviarMailCuenta(aviso, usuario, token);
    } catch (error) {
      // No salió: se puede volver a pedir sin esperar.
      await this.prisma.usuario.updateMany({
        where: { id: usuario.id, ultimoMailCuentaAt: ahora },
        data: { ultimoMailCuentaAt: null },
      });
      throw error;
    }
    return true;
  }

  /**
   * Secreto propio por uso: un enlace nunca sirve como sesión ni para otra cosa.
   * El de recuperación suma el hash actual y deja de valer al cambiar la contraseña.
   */
  private secreto(aviso: AvisoCuenta, passwordHash = ''): string {
    return `${process.env.JWT_SECRET}:${aviso}:${passwordHash}`;
  }

  private leerToken(token: string, secret: string): { sub: string; email: string } {
    try {
      return this.jwtService.verify(token, { secret });
    } catch {
      throw new BadRequestException(ENLACE_INVALIDO);
    }
  }

  private generarToken(usuario: UsuarioToken) {
    return {
      access_token: this.jwtService.sign({
        sub: usuario.id,
        email: usuario.email,
        rol: usuario.rol,
      }),
      usuario: {
        id: usuario.id,
        email: usuario.email,
        nombre: usuario.nombre,
        rol: usuario.rol,
      },
    };
  }
}

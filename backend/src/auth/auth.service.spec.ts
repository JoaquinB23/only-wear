import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { jest } from '@jest/globals';
import { JwtService } from '@nestjs/jwt';
import { Rol } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import type { MailService } from '../mail/mail.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const prisma = {
    usuario: {
      findUnique: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
  };
  const jwt = { sign: jest.fn() };
  const mail = { configurado: false, enviarMailCuenta: jest.fn() };
  let service: AuthService;

  beforeEach(() => {
    jest.resetAllMocks();
    mail.configurado = false;
    jwt.sign.mockReturnValue('signed-token');
    service = new AuthService(
      prisma as unknown as PrismaService,
      jwt as unknown as JwtService,
      mail as unknown as MailService,
    );
  });

  it('registra un usuario con contraseña hasheada y devuelve su rol', async () => {
    prisma.usuario.findUnique.mockResolvedValue(null);
    prisma.usuario.create.mockImplementation(
      ({ data }: { data: { email: string; password: string; nombre?: string } }) => ({
        id: 'user-id',
        email: data.email,
        password: data.password,
        nombre: data.nombre ?? null,
        rol: Rol.CLIENTE,
      }),
    );

    const result = await service.register({
      email: 'cliente@onlywear.local',
      password: 'password123',
    });

    const created = prisma.usuario.create.mock.calls[0][0] as {
      data: { password: string };
    };
    expect(created.data.password).not.toBe('password123');
    expect(await bcrypt.compare('password123', created.data.password)).toBe(true);
    expect(result).toEqual({
      access_token: 'signed-token',
      usuario: {
        id: 'user-id',
        email: 'cliente@onlywear.local',
        nombre: null,
        rol: Rol.CLIENTE,
      },
    });
    expect(jwt.sign).toHaveBeenCalledWith({
      sub: 'user-id',
      email: 'cliente@onlywear.local',
      rol: Rol.CLIENTE,
    });
  });

  it('rechaza un email ya registrado', async () => {
    prisma.usuario.findUnique.mockResolvedValue({ id: 'existing' });

    await expect(
      service.register({ email: 'cliente@onlywear.local', password: 'password123' }),
    ).rejects.toThrow(ConflictException);
  });

  it('incluye el rol del administrador en el JWT al iniciar sesión', async () => {
    const password = await bcrypt.hash('password123', 4);
    prisma.usuario.findUnique.mockResolvedValue({
      id: 'admin-id',
      email: 'admin@onlywear.local',
      password,
      nombre: 'Admin',
      rol: Rol.ADMINISTRADOR,
    });

    const result = await service.login({
      email: 'admin@onlywear.local',
      password: 'password123',
    });

    expect(result.usuario.rol).toBe(Rol.ADMINISTRADOR);
    expect(jwt.sign).toHaveBeenCalledWith(
      expect.objectContaining({ sub: 'admin-id', rol: Rol.ADMINISTRADOR }),
    );
  });

  it('rechaza credenciales inválidas', async () => {
    prisma.usuario.findUnique.mockResolvedValue({
      id: 'user-id',
      password: await bcrypt.hash('otra-password', 4),
    });

    await expect(
      service.login({ email: 'cliente@onlywear.local', password: 'password123' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('devuelve el rol actual del usuario en /auth/me', async () => {
    prisma.usuario.findUnique.mockResolvedValue({
      id: 'admin-id',
      email: 'admin@onlywear.local',
      nombre: 'Admin',
      rol: Rol.ADMINISTRADOR,
    });

    await expect(service.me('admin-id')).resolves.toEqual(
      expect.objectContaining({ id: 'admin-id', rol: Rol.ADMINISTRADOR }),
    );
  });

  describe('verificación y recuperación', () => {
    const jwtReal = new JwtService({ secret: 'secreto-sesion' });
    const secretoOriginal = process.env.JWT_SECRET;
    let usuario: Record<string, unknown>;

    beforeEach(() => {
      process.env.JWT_SECRET = 'secreto-sesion';
      mail.configurado = true;
      usuario = {
        id: 'user-id',
        email: 'ana@example.com',
        nombre: 'Ana',
        rol: Rol.CLIENTE,
        password: 'hash-actual',
        emailVerificadoAt: null,
      };
      prisma.usuario.findUnique.mockImplementation(async () => usuario);
      prisma.usuario.updateMany.mockResolvedValue({ count: 1 });
      service = new AuthService(
        prisma as unknown as PrismaService,
        jwtReal,
        mail as unknown as MailService,
      );
    });

    afterAll(() => {
      if (secretoOriginal === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = secretoOriginal;
    });

    async function pedirEnlace(aviso: 'verificar' | 'recuperar'): Promise<string> {
      if (aviso === 'verificar') await service.reenviarVerificacion('user-id');
      else await service.recuperar('ana@example.com');
      await new Promise(setImmediate);
      const llamada = mail.enviarMailCuenta.mock.calls.at(-1)!;
      expect(llamada[0]).toBe(aviso);
      return llamada[2] as string;
    }

    it('confirma el correo con el enlace enviado', async () => {
      const token = await pedirEnlace('verificar');
      await expect(service.verificar(token)).resolves.toEqual({ verificado: true });
      expect(prisma.usuario.updateMany).toHaveBeenLastCalledWith({
        where: { id: 'user-id', email: 'ana@example.com', emailVerificadoAt: null },
        data: { emailVerificadoAt: expect.any(Date) },
      });
    });

    it('un enlace no sirve como sesión ni para otro uso', async () => {
      const verificar = await pedirEnlace('verificar');
      const recuperar = await pedirEnlace('recuperar');
      const sesion = jwtReal.sign({ sub: 'user-id', email: 'ana@example.com' });

      expect(() => jwtReal.verify(verificar)).toThrow();
      expect(() => jwtReal.verify(recuperar)).toThrow();
      await expect(service.verificar(recuperar)).rejects.toThrow(BadRequestException);
      await expect(service.verificar(sesion)).rejects.toThrow(BadRequestException);
      for (const token of [verificar, sesion, 'cualquiera']) {
        await expect(service.restablecer({ token, password: 'nueva-clave' })).rejects.toThrow(
          BadRequestException,
        );
      }
    });

    it('cambia la contraseña una sola vez, cierra sesiones y verifica el correo', async () => {
      const token = await pedirEnlace('recuperar');
      const result = await service.restablecer({ token, password: 'nueva-clave' });

      expect(result.access_token).toEqual(expect.any(String));
      const { where, data } = prisma.usuario.updateMany.mock.calls.at(-1)![0] as {
        where: object;
        data: { password: string };
      };
      expect(where).toEqual({ id: 'user-id', password: 'hash-actual' });
      expect(data).toMatchObject({
        emailVerificadoAt: expect.any(Date),
        sesionesDesde: expect.any(Date),
      });
      expect(await bcrypt.compare('nueva-clave', data.password)).toBe(true);

      usuario.password = data.password;
      await expect(service.restablecer({ token, password: 'otra-clave' })).rejects.toThrow(
        'El enlace venció',
      );
    });

    it('responde igual si la cuenta no existe', async () => {
      prisma.usuario.findUnique.mockResolvedValue(null);
      await expect(service.recuperar('nadie@example.com')).resolves.toEqual({ recibido: true });
      expect(mail.enviarMailCuenta).not.toHaveBeenCalled();

      mail.configurado = false;
      await expect(service.recuperar('nadie@example.com')).rejects.toThrow(
        ServiceUnavailableException,
      );
    });

    it('espera un minuto entre mails, salvo que el anterior haya fallado', async () => {
      prisma.usuario.updateMany.mockResolvedValueOnce({ count: 0 });
      await expect(service.reenviarVerificacion('user-id')).rejects.toThrow('Esperá un minuto');

      mail.enviarMailCuenta.mockRejectedValueOnce(new BadGatewayException());
      await expect(service.reenviarVerificacion('user-id')).rejects.toThrow(BadGatewayException);
      expect(prisma.usuario.updateMany).toHaveBeenLastCalledWith(
        expect.objectContaining({ data: { ultimoMailCuentaAt: null } }),
      );
    });

    it('/auth/me pide verificar solo si hay mails configurados', async () => {
      await expect(service.me('user-id')).resolves.toMatchObject({ debeVerificarEmail: true });
      mail.configurado = false;
      await expect(service.me('user-id')).resolves.toMatchObject({ debeVerificarEmail: false });
    });
  });
});

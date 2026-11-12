import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { jest } from '@jest/globals';
import { JwtService } from '@nestjs/jwt';
import { Rol } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const prisma = {
    usuario: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  };
  const jwt = { sign: jest.fn() };
  let service: AuthService;

  beforeEach(() => {
    jest.resetAllMocks();
    jwt.sign.mockReturnValue('signed-token');
    service = new AuthService(
      prisma as unknown as PrismaService,
      jwt as unknown as JwtService,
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
});

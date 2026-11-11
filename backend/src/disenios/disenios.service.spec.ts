import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { jest } from '@jest/globals';
import { Rol, Talle } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-request.interface';
import type { PrismaService } from '../prisma/prisma.service';
import { DiseniosService } from './disenios.service';

describe('DiseniosService', () => {
  const prisma = {
    precioPersonalizado: { findUnique: jest.fn() },
    disenioPersonalizado: { create: jest.fn(), findUnique: jest.fn() },
  };
  let service: DiseniosService;

  const cliente: AuthenticatedUser = {
    userId: 'usuario-1',
    email: 'cliente@onlywear.local',
    rol: Rol.CLIENTE,
  };
  const admin: AuthenticatedUser = {
    userId: 'admin-1',
    email: 'admin@onlywear.local',
    rol: Rol.ADMINISTRADOR,
  };

  const dto = {
    imagenUrl: 'http://localhost:3001/uploads/disenio.png',
    posicionX: 50,
    posicionY: 44,
    escala: 1,
    talle: Talle.M,
  };

  beforeEach(() => {
    jest.resetAllMocks();
    service = new DiseniosService(prisma as unknown as PrismaService);
  });

  it('creates a design with the server-side price for the size', async () => {
    prisma.precioPersonalizado.findUnique.mockResolvedValue({
      talle: Talle.M,
      precio: 24900,
    });
    prisma.disenioPersonalizado.create.mockResolvedValue({ id: 'disenio-1' });

    await service.create('usuario-1', dto);

    expect(prisma.precioPersonalizado.findUnique).toHaveBeenCalledWith({
      where: { talle: Talle.M },
    });
    expect(prisma.disenioPersonalizado.create).toHaveBeenCalledWith({
      data: {
        usuarioId: 'usuario-1',
        imagenUrl: dto.imagenUrl,
        posicionX: 50,
        posicionY: 44,
        escala: 1,
        talle: Talle.M,
        precio: 24900,
      },
    });
  });

  it('rejects a size without a configured price', async () => {
    prisma.precioPersonalizado.findUnique.mockResolvedValue(null);

    await expect(service.create('usuario-1', dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.disenioPersonalizado.create).not.toHaveBeenCalled();
  });

  it('rejects an image that is neither http(s) nor /uploads', async () => {
    await expect(
      service.create('usuario-1', { ...dto, imagenUrl: 'javascript:alert(1)' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.precioPersonalizado.findUnique).not.toHaveBeenCalled();
  });

  it('lets the owner read the design', async () => {
    prisma.disenioPersonalizado.findUnique.mockResolvedValue({
      id: 'disenio-1',
      usuarioId: 'usuario-1',
    });

    await expect(
      service.findOneForUser('disenio-1', cliente),
    ).resolves.toMatchObject({ id: 'disenio-1' });
  });

  it('lets an administrator read any design', async () => {
    prisma.disenioPersonalizado.findUnique.mockResolvedValue({
      id: 'disenio-1',
      usuarioId: 'otro-usuario',
    });

    await expect(
      service.findOneForUser('disenio-1', admin),
    ).resolves.toMatchObject({ id: 'disenio-1' });
  });

  it('rejects a client reading another user design', async () => {
    prisma.disenioPersonalizado.findUnique.mockResolvedValue({
      id: 'disenio-1',
      usuarioId: 'otro-usuario',
    });

    await expect(
      service.findOneForUser('disenio-1', cliente),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('returns 404 for a missing design', async () => {
    prisma.disenioPersonalizado.findUnique.mockResolvedValue(null);

    await expect(
      service.findOneForUser('disenio-1', cliente),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

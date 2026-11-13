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
    imagenUrl: '/uploads/550e8400-e29b-41d4-a716-446655440000.png',
    posicionX: 50,
    posicionY: 44,
    escala: 1,
    talle: Talle.M,
  };

  beforeEach(() => {
    jest.resetAllMocks();
    delete process.env.CLOUDINARY_URL;
    service = new DiseniosService(prisma as unknown as PrismaService);
  });

  afterAll(() => {
    if (envOriginal.cloudinary === undefined)
      delete process.env.CLOUDINARY_URL;
    else process.env.CLOUDINARY_URL = envOriginal.cloudinary;
  });

  const envOriginal = { cloudinary: process.env.CLOUDINARY_URL };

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

  it.each([
    'https://example.com/image.png',
    '/uploads/disenio.png',
    'javascript:alert(1)',
  ])('rejects an image URL outside the allowed origins: %s', async (imagenUrl) => {
    await expect(
      service.create('usuario-1', { ...dto, imagenUrl }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.precioPersonalizado.findUnique).not.toHaveBeenCalled();
  });

  it('accepts a URL from the configured Cloudinary account', async () => {
    process.env.CLOUDINARY_URL = 'cloudinary://key:secret@demo';
    prisma.precioPersonalizado.findUnique.mockResolvedValue({
      talle: Talle.M,
      precio: 24900,
    });
    prisma.disenioPersonalizado.create.mockResolvedValue({ id: 'disenio-1' });

    await expect(
      service.create('usuario-1', {
        ...dto,
        imagenUrl: 'https://res.cloudinary.com/demo/image/upload/v123/disenio.png',
      }),
    ).resolves.toMatchObject({ id: 'disenio-1' });
  });

  it('rejects a Cloudinary URL when it belongs to another account', async () => {
    process.env.CLOUDINARY_URL = 'cloudinary://key:secret@demo';
    await expect(
      service.create('usuario-1', {
        ...dto,
        imagenUrl:
          'https://res.cloudinary.com/other/image/upload/v123/disenio.png',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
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

import { jest } from '@jest/globals';
import { Talle } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { PersonalizadorService } from './personalizador.service';

describe('PersonalizadorService', () => {
  const prisma = {
    precioPersonalizado: {
      findMany: jest.fn(),
      upsert: jest.fn(),
    },
  };
  let service: PersonalizadorService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new PersonalizadorService(prisma as unknown as PrismaService);
  });

  it('lists the public prices ordered by size', async () => {
    prisma.precioPersonalizado.findMany.mockResolvedValue([]);

    await service.findPrecios();

    expect(prisma.precioPersonalizado.findMany).toHaveBeenCalledWith({
      orderBy: { talle: 'asc' },
    });
  });

  it('upserts the price set by an administrator', async () => {
    prisma.precioPersonalizado.upsert.mockResolvedValue({
      talle: Talle.XL,
      precio: 31000,
    });

    await service.updatePrecio(Talle.XL, 31000);

    expect(prisma.precioPersonalizado.upsert).toHaveBeenCalledWith({
      where: { talle: Talle.XL },
      update: { precio: 31000 },
      create: { talle: Talle.XL, precio: 31000 },
    });
  });
});

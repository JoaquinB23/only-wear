import { jest } from '@jest/globals';
import { Talle } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { PersonalizadorService } from './personalizador.service';

describe('PersonalizadorService', () => {
  const prisma = {
    precioRemeraLisa: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
  };
  let service: PersonalizadorService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new PersonalizadorService(prisma as unknown as PrismaService);
  });

  it('lists the public prices ordered by size', async () => {
    prisma.precioRemeraLisa.findUnique.mockResolvedValue({ precio: 123, updatedAt: new Date() });
    const precios = await service.findPrecios();
    expect(precios.map(p => p.talle)).toEqual(Object.values(Talle));
    expect(precios.every(p => p.precio === 123)).toBe(true);
  });

  it('upserts the price set by an administrator', async () => {
    prisma.precioRemeraLisa.upsert.mockResolvedValue({
      talle: Talle.XL,
      precio: 31000,
    });

    await service.updatePrecio(31000);

    expect(prisma.precioRemeraLisa.upsert).toHaveBeenCalledWith({
      where: { id: 1 },
      update: { precio: 31000 },
      create: { id: 1, precio: 31000 },
    });
  });
});

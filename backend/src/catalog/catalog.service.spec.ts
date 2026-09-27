import { ConflictException, NotFoundException } from '@nestjs/common';
import { jest } from '@jest/globals';
import { PrismaService } from '../prisma/prisma.service';
import { CatalogService } from './catalog.service';

describe('CatalogService', () => {
  const prisma = {
    producto: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    talleProducto: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    itemPedido: {
      count: jest.fn(),
    },
  };
  let service: CatalogService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new CatalogService(prisma as unknown as PrismaService);
  });

  it('lists only visible products for the public catalog, including sizes', async () => {
    prisma.producto.findMany.mockResolvedValue([]);

    await service.findPublic();

    expect(prisma.producto.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { visible: true },
        include: { talles: true },
      }),
    );
  });

  it('returns hidden products in the admin listing', async () => {
    prisma.producto.findMany.mockResolvedValue([]);

    await service.findAllForAdmin();

    expect(prisma.producto.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ include: { talles: true } }),
    );
    expect(prisma.producto.findMany.mock.calls[0][0]).not.toHaveProperty(
      'where',
    );
  });

  it('hides a product by updating visible instead of deleting it', async () => {
    prisma.producto.findUnique.mockResolvedValue({ id: 'product-id' });
    prisma.producto.update.mockResolvedValue({
      id: 'product-id',
      visible: false,
    });

    await service.hide('product-id');

    expect(prisma.producto.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'product-id' },
        data: { visible: false },
      }),
    );
    expect(prisma.producto.delete).toBeUndefined();
  });

  it('does not expose a hidden product through the public detail endpoint', async () => {
    prisma.producto.findUnique.mockResolvedValue({
      id: 'product-id',
      visible: false,
    });

    await expect(service.findOnePublic('product-id')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('prevents deleting a size already referenced by an order item', async () => {
    prisma.talleProducto.findUnique.mockResolvedValue({
      id: 'size-id',
      productoId: 'product-id',
    });
    prisma.itemPedido.count.mockResolvedValue(1);

    await expect(
      service.removeSize('product-id', 'size-id'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.talleProducto.delete).not.toHaveBeenCalled();
  });
});

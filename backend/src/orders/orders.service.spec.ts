import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { jest } from '@jest/globals';
import { EstadoPedido, Rol } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-request.interface';
import { PrismaService } from '../prisma/prisma.service';
import { OrdersService } from './orders.service';

describe('OrdersService', () => {
  const prisma = {
    pedido: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
  };
  let service: OrdersService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new OrdersService(prisma as unknown as PrismaService);
  });

  it('filters the admin order list by state', async () => {
    prisma.pedido.findMany.mockResolvedValue([]);

    await service.findAll(EstadoPedido.EN_PRODUCCION);

    expect(prisma.pedido.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { estado: EstadoPedido.EN_PRODUCCION },
      }),
    );
  });

  it('lists only the authenticated user orders, newest first', async () => {
    prisma.pedido.findMany.mockResolvedValue([]);

    await service.findMine('client-id');

    expect(prisma.pedido.findMany).toHaveBeenCalledWith({
      where: { usuarioId: 'client-id' },
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
  });

  it('lets an admin read any order', async () => {
    prisma.pedido.findUnique.mockResolvedValue({
      id: 'order-id',
      usuarioId: 'other-user',
      items: [],
    });
    const admin: AuthenticatedUser = {
      userId: 'admin-id',
      email: 'admin@onlywear.local',
      rol: Rol.ADMINISTRADOR,
    };

    await expect(service.findOneForUser('order-id', admin)).resolves.toEqual(
      expect.objectContaining({ id: 'order-id' }),
    );
  });

  it('rejects a client reading another user order', async () => {
    prisma.pedido.findUnique.mockResolvedValue({
      id: 'order-id',
      usuarioId: 'other-user',
      items: [],
    });
    const client: AuthenticatedUser = {
      userId: 'client-id',
      email: 'cliente@onlywear.local',
      rol: Rol.CLIENTE,
    };

    await expect(service.findOneForUser('order-id', client)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('allows a paid order to be sent', async () => {
    prisma.pedido.findUnique
      .mockResolvedValueOnce({ id: 'order-id', estado: EstadoPedido.PAGADO })
      .mockResolvedValueOnce({
        id: 'order-id',
        estado: EstadoPedido.ENVIADO,
        items: [],
      });
    prisma.pedido.updateMany.mockResolvedValue({ count: 1 });

    await service.updateStatus('order-id', EstadoPedido.ENVIADO);

    expect(prisma.pedido.updateMany).toHaveBeenCalledWith({
      where: { id: 'order-id', estado: EstadoPedido.PAGADO },
      data: { estado: EstadoPedido.ENVIADO },
    });
  });

  it('rejects sending an unpaid order with a clear error', async () => {
    prisma.pedido.findUnique.mockResolvedValue({
      id: 'order-id',
      estado: EstadoPedido.PENDIENTE,
    });

    await expect(
      service.updateStatus('order-id', EstadoPedido.ENVIADO),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.updateStatus('order-id', EstadoPedido.ENVIADO),
    ).rejects.toThrow(
      'Un pedido solo puede pasar a ENVIADO desde PAGADO o EN_PRODUCCION.',
    );
    expect(prisma.pedido.updateMany).not.toHaveBeenCalled();
  });

  it('rejects skipped transitions outside the allowed order flow', async () => {
    prisma.pedido.findUnique.mockResolvedValue({
      id: 'order-id',
      estado: EstadoPedido.PENDIENTE,
    });

    await expect(
      service.updateStatus('order-id', EstadoPedido.ENTREGADO),
    ).rejects.toThrow('Transición de estado no permitida');
  });
});

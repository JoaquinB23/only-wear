import { ConflictException, ForbiddenException } from '@nestjs/common';
import { jest } from '@jest/globals';
import { EstadoPedido, Rol, TipoItem } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-request.interface';
import type { MailService } from '../mail/mail.service';
import type { PaymentsService } from '../payments/payments.service';
import { PrismaService } from '../prisma/prisma.service';
import { OrdersService } from './orders.service';

describe('OrdersService', () => {
  const prisma = {
    pedido: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
    talleProducto: {
      updateMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const payments = {
    expirarPreferencia: jest.fn(),
  };
  const mail = { notificarPedido: jest.fn(), enviarMailPedido: jest.fn() };
  let service: OrdersService;

  const cliente: AuthenticatedUser = {
    userId: 'client-id',
    email: 'cliente@onlywear.local',
    rol: Rol.CLIENTE,
  };

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation(
      async (callback: (tx: typeof prisma) => Promise<unknown>) => callback(prisma),
    );
    payments.expirarPreferencia.mockResolvedValue(undefined);
    service = new OrdersService(
      prisma as unknown as PrismaService,
      payments as unknown as PaymentsService,
      mail as unknown as MailService,
    );
  });

  it('filters the admin order list by state', async () => {
    prisma.pedido.findMany.mockResolvedValue([]);

    await service.findAll(EstadoPedido.EN_PRODUCCION);

    expect(prisma.pedido.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { estado: EstadoPedido.EN_PRODUCCION },
        include: expect.objectContaining({ usuario: { select: { email: true } } }),
      }),
    );
  });

  it('lists only the authenticated user orders, newest first', async () => {
    prisma.pedido.findMany.mockResolvedValue([]);

    await service.findMine('client-id');

    expect(prisma.pedido.findMany).toHaveBeenCalledWith({
      where: { usuarioId: 'client-id' },
      include: {
        items: {
          include: {
            talleProducto: { include: { producto: true } },
            disenioPersonalizado: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  });

  it('resolves a payment review once', async () => {
    prisma.pedido.findUnique.mockResolvedValue({ id: 'order-id' });
    prisma.pedido.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });

    await expect(service.resolverRevision('order-id')).resolves.toEqual({ id: 'order-id' });
    await expect(service.resolverRevision('order-id')).rejects.toThrow(ConflictException);
    expect(prisma.pedido.updateMany).toHaveBeenCalledWith({
      where: { id: 'order-id', revisionPago: { not: null }, revisionResueltaAt: null },
      data: { revisionResueltaAt: expect.any(Date) },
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

    await expect(service.findOneForUser('order-id', cliente)).rejects.toThrow(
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
    expect(mail.notificarPedido).toHaveBeenCalledWith('order-id');
  });

  it('rejects sending an unpaid order with 409 and a clear error', async () => {
    prisma.pedido.findUnique.mockResolvedValue({
      id: 'order-id',
      estado: EstadoPedido.PENDIENTE,
    });

    await expect(
      service.updateStatus('order-id', EstadoPedido.ENVIADO),
    ).rejects.toThrow(ConflictException);
    await expect(
      service.updateStatus('order-id', EstadoPedido.ENVIADO),
    ).rejects.toThrow(
      'Un pedido solo puede pasar a ENVIADO desde PAGADO o EN_PRODUCCION.',
    );
    expect(prisma.pedido.updateMany).not.toHaveBeenCalled();
    expect(mail.notificarPedido).not.toHaveBeenCalled();
  });

  it('rejects skipped transitions with 409 and lists the allowed states', async () => {
    prisma.pedido.findUnique.mockResolvedValue({
      id: 'order-id',
      estado: EstadoPedido.PENDIENTE,
    });

    await expect(
      service.updateStatus('order-id', EstadoPedido.ENTREGADO),
    ).rejects.toThrow(ConflictException);
    await expect(
      service.updateStatus('order-id', EstadoPedido.ENTREGADO),
    ).rejects.toThrow('Desde PENDIENTE solo podés pasar a PAGADO.');
  });

  it('does not allow cancelling through the status endpoint', async () => {
    await expect(
      service.updateStatus('order-id', EstadoPedido.CANCELADO),
    ).rejects.toThrow(ConflictException);
    expect(prisma.pedido.findUnique).not.toHaveBeenCalled();
    expect(prisma.pedido.updateMany).not.toHaveBeenCalled();
  });

  it('cancels a pending order and restores catalog stock', async () => {
    prisma.pedido.findUnique
      .mockResolvedValueOnce({
        id: 'order-id',
        usuarioId: 'client-id',
        estado: EstadoPedido.PENDIENTE,
        mpPreferenceId: 'pref-1',
        items: [
          { tipo: TipoItem.CATALOGO, talleProductoId: 'talle-1', cantidad: 2 },
          { tipo: TipoItem.PERSONALIZADO, talleProductoId: null, cantidad: 1 },
        ],
      })
      .mockResolvedValueOnce({
        id: 'order-id',
        estado: EstadoPedido.CANCELADO,
        mpPreferenceId: 'pref-1',
        items: [],
      });
    prisma.pedido.updateMany.mockResolvedValue({ count: 1 });
    prisma.talleProducto.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.cancelar('order-id', cliente);

    expect(prisma.pedido.updateMany).toHaveBeenCalledWith({
      where: { id: 'order-id', estado: EstadoPedido.PENDIENTE },
      data: { estado: EstadoPedido.CANCELADO },
    });
    expect(prisma.talleProducto.updateMany).toHaveBeenCalledTimes(1);
    expect(prisma.talleProducto.updateMany).toHaveBeenCalledWith({
      where: { id: 'talle-1' },
      data: { stock: { increment: 2 } },
    });
    expect(result?.estado).toBe(EstadoPedido.CANCELADO);
    expect(payments.expirarPreferencia).toHaveBeenCalledWith(
      'pref-1',
      'pedido cancelado',
    );
  });

  it('does not try to expire a preference when the order had none', async () => {
    prisma.pedido.findUnique
      .mockResolvedValueOnce({
        id: 'order-id',
        usuarioId: 'client-id',
        estado: EstadoPedido.PENDIENTE,
        mpPreferenceId: null,
        items: [],
      })
      .mockResolvedValueOnce({
        id: 'order-id',
        estado: EstadoPedido.CANCELADO,
        items: [],
      });
    prisma.pedido.updateMany.mockResolvedValue({ count: 1 });

    await service.cancelar('order-id', cliente);

    expect(payments.expirarPreferencia).not.toHaveBeenCalled();
  });

  it('rejects cancelling another user order', async () => {
    prisma.pedido.findUnique.mockResolvedValue({
      id: 'order-id',
      usuarioId: 'other-user',
      estado: EstadoPedido.PENDIENTE,
      items: [],
    });

    await expect(service.cancelar('order-id', cliente)).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.pedido.updateMany).not.toHaveBeenCalled();
  });

  it('rejects cancelling an order that is not pending', async () => {
    prisma.pedido.findUnique.mockResolvedValue({
      id: 'order-id',
      usuarioId: 'client-id',
      estado: EstadoPedido.PAGADO,
      items: [],
    });

    await expect(service.cancelar('order-id', cliente)).rejects.toThrow(
      ConflictException,
    );
    await expect(service.cancelar('order-id', cliente)).rejects.toThrow(
      'Solo se pueden cancelar pedidos PENDIENTES.',
    );
    expect(prisma.pedido.updateMany).not.toHaveBeenCalled();
    expect(prisma.talleProducto.updateMany).not.toHaveBeenCalled();
  });

  it('rejects cancelling an already cancelled order', async () => {
    prisma.pedido.findUnique.mockResolvedValue({
      id: 'order-id',
      usuarioId: 'client-id',
      estado: EstadoPedido.CANCELADO,
      items: [],
    });

    await expect(service.cancelar('order-id', cliente)).rejects.toThrow(
      'El pedido ya está cancelado.',
    );
    expect(prisma.pedido.updateMany).not.toHaveBeenCalled();
  });

  it('does not restore stock if another request cancelled the order first', async () => {
    prisma.pedido.findUnique.mockResolvedValue({
      id: 'order-id',
      usuarioId: 'client-id',
      estado: EstadoPedido.PENDIENTE,
      items: [{ tipo: TipoItem.CATALOGO, talleProductoId: 'talle-1', cantidad: 1 }],
    });
    prisma.pedido.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.cancelar('order-id', cliente)).rejects.toThrow(
      ConflictException,
    );
    expect(prisma.talleProducto.updateMany).not.toHaveBeenCalled();
  });
});

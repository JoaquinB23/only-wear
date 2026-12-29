import { BadRequestException, NotFoundException } from '@nestjs/common';
import { jest } from '@jest/globals';
import {
  MetodoPago,
  Prisma,
  Talle,
  TipoEntrega,
  TipoItem,
} from '@prisma/client';
import type { MailService } from '../mail/mail.service';
import type { PrismaService } from '../prisma/prisma.service';
import { CheckoutService } from './checkout.service';
import type { CreateCheckoutDto } from './dto/create-checkout.dto';

describe('CheckoutService', () => {
  const tx = {
    talleProducto: {
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
    disenioPersonalizado: {
      findUnique: jest.fn(),
    },
    precioRemeraLisa: {
      findUnique: jest.fn(),
    },
    pedido: {
      create: jest.fn(),
      findUnique: jest.fn(),
    },
    itemPedido: {
      createMany: jest.fn(),
    },
  };
  const prisma = {
    $transaction: jest.fn(),
  };
  const mail = { configurado: false, notificarPedido: jest.fn() };
  let service: CheckoutService;

  function dto(items: CreateCheckoutDto['items']): CreateCheckoutDto {
    return {
      items,
      metodoPago: MetodoPago.MERCADO_PAGO,
      tipoEntrega: TipoEntrega.ENCUENTRO_LOCAL,
      localidad: 'Resistencia',
      telefonoContacto: '3624123456',
    };
  }

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation(
      async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
    );
    tx.pedido.create.mockResolvedValue({ id: 'pedido-1' });
    tx.pedido.findUnique.mockResolvedValue({ id: 'pedido-1' });
    tx.itemPedido.createMany.mockResolvedValue({ count: 1 });
    service = new CheckoutService(
      prisma as unknown as PrismaService,
      mail as unknown as MailService,
    );
  });

  it.each([
    [MetodoPago.MERCADO_PAGO, TipoEntrega.ENCUENTRO_LOCAL],
    [MetodoPago.MERCADO_PAGO, TipoEntrega.ENVIO_EN_EL_DIA],
    [MetodoPago.EFECTIVO, TipoEntrega.ENCUENTRO_LOCAL],
  ])('rejects %s with %s outside the coverage zone', async (metodoPago, tipoEntrega) => {
    await expect(
      service.crearPedido('usuario-1', {
        ...dto([{ tipo: TipoItem.CATALOGO, talleProductoId: 'talle-1', cantidad: 1 }]),
        metodoPago,
        tipoEntrega,
        localidad: 'Córdoba',
        direccion: 'Calle 1',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('uses the catalog price from the server and reserves stock', async () => {
    tx.talleProducto.findUnique.mockResolvedValue({
      id: 'talle-1',
      talle: Talle.M,
      precio: new Prisma.Decimal(25000),
      stock: 5,
      producto: { visible: true, nombre: 'Remera' },
    });
    tx.talleProducto.updateMany.mockResolvedValue({ count: 1 });

    await service.crearPedido(
      'usuario-1',
      dto([{ tipo: TipoItem.CATALOGO, talleProductoId: 'talle-1', cantidad: 2 }]),
    );

    expect(tx.talleProducto.updateMany).toHaveBeenCalledWith({
      where: { id: 'talle-1', stock: { gte: 2 } },
      data: { stock: { decrement: 2 } },
    });
    expect(tx.itemPedido.createMany).toHaveBeenCalledWith({
      data: [
        {
          pedidoId: 'pedido-1',
          tipo: TipoItem.CATALOGO,
          talleProductoId: 'talle-1',
          cantidad: 2,
          precioUnitario: new Prisma.Decimal(25000),
        },
      ],
    });
    expect(tx.pedido.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        total: new Prisma.Decimal(50000),
      }),
    });
  });

  it('requires a verified email once mails are configured', async () => {
    const prismaMock = prisma as unknown as { usuario?: { findUnique: jest.Mock } };
    prismaMock.usuario = { findUnique: jest.fn(async () => ({ emailVerificadoAt: null })) };
    mail.configurado = true;
    try {
      await expect(
        service.crearPedido('usuario-1', dto([
          { tipo: TipoItem.PERSONALIZADO, disenioPersonalizadoId: 'disenio-1', cantidad: 1 },
        ])),
      ).rejects.toThrow('Confirmá tu correo antes de comprar');
      expect(prisma.$transaction).not.toHaveBeenCalled();
    } finally {
      mail.configurado = false;
    }
  });

  it('sends the received mail right away only for cash orders', async () => {
    tx.disenioPersonalizado.findUnique.mockResolvedValue({ id: 'disenio-1', usuarioId: 'usuario-1' });
    tx.precioRemeraLisa.findUnique.mockResolvedValue({ precio: new Prisma.Decimal(1) });
    const base = dto([
      { tipo: TipoItem.PERSONALIZADO, disenioPersonalizadoId: 'disenio-1', cantidad: 1 },
    ]);

    await service.crearPedido('usuario-1', base);
    expect(mail.notificarPedido).not.toHaveBeenCalled();

    await service.crearPedido('usuario-1', { ...base, metodoPago: MetodoPago.EFECTIVO });
    expect(mail.notificarPedido).toHaveBeenCalledWith('pedido-1');
  });

  it('uses the current PrecioPersonalizado, not the design snapshot', async () => {
    tx.disenioPersonalizado.findUnique.mockResolvedValue({
      id: 'disenio-1',
      usuarioId: 'usuario-1',
      talle: Talle.L,
      precio: new Prisma.Decimal(1),
    });
    tx.precioRemeraLisa.findUnique.mockResolvedValue({
      talle: Talle.L,
      precio: new Prisma.Decimal(27000),
    });

    await service.crearPedido(
      'usuario-1',
      dto([
        {
          tipo: TipoItem.PERSONALIZADO,
          disenioPersonalizadoId: 'disenio-1',
          cantidad: 1,
        },
      ]),
    );

    expect(tx.precioRemeraLisa.findUnique).toHaveBeenCalledWith({
      where: { id: 1 },
    });
    expect(tx.itemPedido.createMany).toHaveBeenCalledWith({
      data: [
        {
          pedidoId: 'pedido-1',
          tipo: TipoItem.PERSONALIZADO,
          disenioPersonalizadoId: 'disenio-1',
          cantidad: 1,
          precioUnitario: new Prisma.Decimal(27000),
        },
      ],
    });
  });

  it('rejects a personalized item without a configured price', async () => {
    tx.disenioPersonalizado.findUnique.mockResolvedValue({
      id: 'disenio-1',
      usuarioId: 'usuario-1',
      talle: Talle.L,
      precio: new Prisma.Decimal(1),
    });
    tx.precioRemeraLisa.findUnique.mockResolvedValue(null);

    await expect(
      service.crearPedido(
        'usuario-1',
        dto([
          {
            tipo: TipoItem.PERSONALIZADO,
            disenioPersonalizadoId: 'disenio-1',
            cantidad: 1,
          },
        ]),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.pedido.create).not.toHaveBeenCalled();
  });

  it('rejects a catalog item that also carries a design id', async () => {
    await expect(
      service.crearPedido(
        'usuario-1',
        dto([
          {
            tipo: TipoItem.CATALOGO,
            talleProductoId: 'talle-1',
            disenioPersonalizadoId: 'disenio-1',
            cantidad: 1,
          },
        ]),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.talleProducto.findUnique).not.toHaveBeenCalled();
  });

  it('rejects a personalized item that also carries a size id', async () => {
    await expect(
      service.crearPedido(
        'usuario-1',
        dto([
          {
            tipo: TipoItem.PERSONALIZADO,
            talleProductoId: 'talle-1',
            disenioPersonalizadoId: 'disenio-1',
            cantidad: 1,
          },
        ]),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.disenioPersonalizado.findUnique).not.toHaveBeenCalled();
  });

  it('does not allow using another user design', async () => {
    tx.disenioPersonalizado.findUnique.mockResolvedValue({
      id: 'disenio-1',
      usuarioId: 'otro-usuario',
      talle: Talle.M,
      precio: new Prisma.Decimal(24900),
    });

    await expect(
      service.crearPedido(
        'usuario-1',
        dto([
          {
            tipo: TipoItem.PERSONALIZADO,
            disenioPersonalizadoId: 'disenio-1',
            cantidad: 1,
          },
        ]),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

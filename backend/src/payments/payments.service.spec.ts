import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { jest } from '@jest/globals';
import { createHmac } from 'node:crypto';
import { EstadoPedido, MetodoPago, TipoItem } from '@prisma/client';
import type { MailService } from '../mail/mail.service';
import type { PrismaService } from '../prisma/prisma.service';

interface PreferenceRequest {
  body?: Record<string, unknown>;
  updatePreferenceRequest?: Record<string, unknown>;
  id?: string;
}

interface PreferenceResponse {
  id?: string;
  init_point?: string;
  sandbox_init_point?: string;
}

interface PagoMpMock {
  id?: number | string;
  status?: string;
  external_reference?: string | null;
  transaction_amount?: number;
}

const preferenceCreate = jest.fn<
  (request: PreferenceRequest) => Promise<PreferenceResponse>
>();
const preferenceUpdate = jest.fn<
  (request: PreferenceRequest) => Promise<unknown>
>();
const paymentGet = jest.fn<(request: { id: string }) => Promise<PagoMpMock>>();

const paymentSearch = jest.fn<
  (request: unknown) => Promise<{ results?: PagoMpMock[] }>
>();

// Se mockea el SDK antes de importar el servicio: así no se llama a Mercado Pago.
jest.unstable_mockModule('mercadopago', () => ({
  MercadoPagoConfig: class {
    constructor(public readonly options: unknown) {}
  },
  Preference: class {
    create = preferenceCreate;
    update = preferenceUpdate;
  },
  Payment: class {
    get = paymentGet;
    search = paymentSearch;
  },
}));

const { PaymentsService } = await import('./payments.service');

function pedidoBase(overrides: Record<string, unknown> = {}) {
  return {
    id: 'pedido-1',
    usuarioId: 'usuario-1',
    estado: EstadoPedido.PENDIENTE,
    metodoPago: MetodoPago.MERCADO_PAGO,
    total: { toNumber: () => 100 },
    mpPaymentId: null as string | null,
    mpPreferenceId: null as string | null,
    items: [
      {
        id: 'item-1',
        tipo: TipoItem.CATALOGO,
        talleProductoId: 'talle-1' as string | null,
        cantidad: 2,
        precioUnitario: { toNumber: () => 50 },
      },
    ],
    ...overrides,
  };
}

describe('PaymentsService', () => {
  const prisma = {
    pedido: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
    talleProducto: {
      findMany: jest.fn(),
      updateMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const mail = { notificarPedido: jest.fn() };
  let service: InstanceType<typeof PaymentsService>;
  const envOriginal = {
    token: process.env.MP_ACCESS_TOKEN,
    ttl: process.env.MP_PREFERENCE_TTL_MINUTES,
    secret: process.env.MP_WEBHOOK_SECRET,
  };

  beforeEach(() => {
    jest.resetAllMocks();
    process.env.MP_ACCESS_TOKEN = 'test-token';
    process.env.MP_PREFERENCE_TTL_MINUTES = '30';
    delete process.env.MP_WEBHOOK_SECRET;
    prisma.$transaction.mockImplementation(
      async (callback: (tx: typeof prisma) => Promise<unknown>) =>
        callback(prisma),
    );
    paymentSearch.mockResolvedValue({ results: [] });
    prisma.talleProducto.findMany.mockResolvedValue([]);
    prisma.pedido.updateMany.mockResolvedValue({ count: 1 });
    prisma.talleProducto.updateMany.mockResolvedValue({ count: 1 });
    service = new PaymentsService(
      prisma as unknown as PrismaService,
      mail as unknown as MailService,
    );
  });

  afterAll(() => {
    if (envOriginal.token === undefined) delete process.env.MP_ACCESS_TOKEN;
    else process.env.MP_ACCESS_TOKEN = envOriginal.token;

    if (envOriginal.ttl === undefined)
      delete process.env.MP_PREFERENCE_TTL_MINUTES;
    else process.env.MP_PREFERENCE_TTL_MINUTES = envOriginal.ttl;

    if (envOriginal.secret === undefined) delete process.env.MP_WEBHOOK_SECRET;
    else process.env.MP_WEBHOOK_SECRET = envOriginal.secret;
  });

  describe('crearPreferencia', () => {
    it('creates a preference with an expiration window and stores it', async () => {
      prisma.pedido.findUnique.mockResolvedValue(pedidoBase());
      prisma.talleProducto.findMany.mockResolvedValue([
        { id: 'talle-1', talle: 'M', producto: { nombre: 'Remera' } },
      ]);
      preferenceCreate.mockResolvedValue({
        id: 'pref-1',
        init_point: 'https://mp.example/init',
        sandbox_init_point: 'https://mp.example/sandbox',
      });

      const result = await service.crearPreferencia('usuario-1', 'pedido-1');

      expect(preferenceCreate).toHaveBeenCalledTimes(1);
      const body = preferenceCreate.mock.calls[0][0].body as {
        items: Array<Record<string, unknown>>;
        external_reference: string;
        expires: boolean;
        expiration_date_from: string;
        expiration_date_to: string;
      };
      expect(body.external_reference).toBe('pedido-1');
      expect(body.expires).toBe(true);
      expect(body.items[0]).toMatchObject({
        title: 'Remera - Talle M',
        quantity: 2,
        unit_price: 50,
        currency_id: 'ARS',
      });
      const desde = new Date(body.expiration_date_from).getTime();
      const hasta = new Date(body.expiration_date_to).getTime();
      expect(hasta - desde).toBe(30 * 60_000);

      expect(prisma.pedido.updateMany).toHaveBeenCalledWith({
        where: { id: 'pedido-1', estado: EstadoPedido.PENDIENTE },
        data: {
          mpPreferenceId: 'pref-1',
          mpPreferenceExpiresAt: new Date(hasta),
        },
      });
      expect(mail.notificarPedido).toHaveBeenCalledTimes(1);
      expect(result).toMatchObject({
        pedidoId: 'pedido-1',
        preferenceId: 'pref-1',
        initPoint: 'https://mp.example/init',
        sandboxInitPoint: 'https://mp.example/sandbox',
      });
    });

    it('clamps the TTL to 24 hours', async () => {
      process.env.MP_PREFERENCE_TTL_MINUTES = '5000';
      prisma.pedido.findUnique.mockResolvedValue(pedidoBase());
      preferenceCreate.mockResolvedValue({ id: 'pref-1' });

      await service.crearPreferencia('usuario-1', 'pedido-1');

      const body = preferenceCreate.mock.calls[0][0].body as {
        expiration_date_from: string;
        expiration_date_to: string;
      };
      const desde = new Date(body.expiration_date_from).getTime();
      const hasta = new Date(body.expiration_date_to).getTime();
      expect(hasta - desde).toBe(24 * 60 * 60_000);
    });

    it('expires the previous preference before creating a new one', async () => {
      prisma.pedido.findUnique.mockResolvedValue(
        pedidoBase({ mpPreferenceId: 'pref-vieja' }),
      );
      preferenceUpdate.mockResolvedValue({});
      preferenceCreate.mockResolvedValue({ id: 'pref-nueva' });

      await service.crearPreferencia('usuario-1', 'pedido-1');

      expect(preferenceUpdate).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'pref-vieja' }),
      );
      expect(mail.notificarPedido).not.toHaveBeenCalled();
      expect(preferenceCreate).toHaveBeenCalledTimes(1);
    });

    it('does not open a second payment while the previous one is alive', async () => {
      prisma.pedido.findUnique.mockResolvedValue(pedidoBase({ mpPreferenceId: 'pref-vieja' }));
      for (const status of ['in_process', 'approved']) {
        paymentSearch.mockResolvedValue({
          results: [{ id: 5, status, external_reference: 'pedido-1', transaction_amount: 100 }],
        });
        await expect(service.crearPreferencia('usuario-1', 'pedido-1')).rejects.toThrow(
          ConflictException,
        );
      }
      expect(preferenceCreate).not.toHaveBeenCalled();
      expect(prisma.pedido.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: { estado: EstadoPedido.PAGADO, mpPaymentId: '5' } }),
      );
    });

    it('rejects orders from another user without calling Mercado Pago', async () => {
      prisma.pedido.findUnique.mockResolvedValue(
        pedidoBase({ usuarioId: 'otro-usuario' }),
      );

      await expect(
        service.crearPreferencia('usuario-1', 'pedido-1'),
      ).rejects.toThrow(NotFoundException);
      expect(preferenceCreate).not.toHaveBeenCalled();
    });

    it('rejects orders that are not pending or not paid with Mercado Pago', async () => {
      prisma.pedido.findUnique.mockResolvedValue(
        pedidoBase({ estado: EstadoPedido.PAGADO }),
      );
      await expect(
        service.crearPreferencia('usuario-1', 'pedido-1'),
      ).rejects.toThrow(BadRequestException);

      prisma.pedido.findUnique.mockResolvedValue(
        pedidoBase({ metodoPago: MetodoPago.EFECTIVO }),
      );
      await expect(
        service.crearPreferencia('usuario-1', 'pedido-1'),
      ).rejects.toThrow(BadRequestException);
      expect(preferenceCreate).not.toHaveBeenCalled();
    });

    it('cancels the orphan order and restores stock when Mercado Pago fails', async () => {
      prisma.pedido.findUnique.mockResolvedValue(pedidoBase());
      preferenceCreate.mockRejectedValue(new Error('MP caído'));

      await expect(
        service.crearPreferencia('usuario-1', 'pedido-1'),
      ).rejects.toThrow(BadGatewayException);

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.pedido.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'pedido-1',
          estado: EstadoPedido.PENDIENTE,
          mpPaymentId: null,
        },
        data: { estado: EstadoPedido.CANCELADO },
      });
      expect(prisma.talleProducto.updateMany).toHaveBeenCalledWith({
        where: { id: 'talle-1' },
        data: { stock: { increment: 2 } },
      });
    });

    it('returns 503 and cancels the orphan order when the token is missing', async () => {
      process.env.MP_ACCESS_TOKEN = '';
      prisma.pedido.findUnique.mockResolvedValue(pedidoBase());

      await expect(
        service.crearPreferencia('usuario-1', 'pedido-1'),
      ).rejects.toThrow(ServiceUnavailableException);

      expect(preferenceCreate).not.toHaveBeenCalled();
      expect(prisma.pedido.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: { estado: EstadoPedido.CANCELADO } }),
      );
    });

    it('does not restore stock if the order was already cancelled concurrently', async () => {
      prisma.pedido.findUnique.mockResolvedValue(pedidoBase());
      prisma.pedido.updateMany.mockResolvedValue({ count: 0 });
      preferenceCreate.mockRejectedValue(new Error('MP caído'));

      await expect(
        service.crearPreferencia('usuario-1', 'pedido-1'),
      ).rejects.toThrow(BadGatewayException);

      expect(prisma.talleProducto.updateMany).not.toHaveBeenCalled();
    });

    it('expires a freshly created preference if the order stopped being pending', async () => {
      prisma.pedido.findUnique.mockResolvedValue(pedidoBase());
      preferenceCreate.mockResolvedValue({ id: 'pref-1' });
      prisma.pedido.updateMany.mockResolvedValue({ count: 0 });
      preferenceUpdate.mockResolvedValue({});

      await expect(
        service.crearPreferencia('usuario-1', 'pedido-1'),
      ).rejects.toThrow(ConflictException);

      expect(preferenceUpdate).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'pref-1' }),
      );
    });
  });

  describe('sincronizarPago', () => {
    it('marks a pending order as paid when the amount matches', async () => {
      const pedido = pedidoBase();
      prisma.pedido.findUnique
        .mockResolvedValueOnce(pedido)
        .mockResolvedValueOnce({ ...pedido, estado: EstadoPedido.PAGADO });
      paymentGet.mockResolvedValue({
        id: 123,
        status: 'approved',
        external_reference: 'pedido-1',
        transaction_amount: 100,
      });

      const result = await service.sincronizarPago('123', 'usuario-1');

      expect(prisma.pedido.updateMany).toHaveBeenCalledWith({
        where: { id: 'pedido-1', estado: EstadoPedido.PENDIENTE },
        data: { estado: EstadoPedido.PAGADO, mpPaymentId: '123' },
      });
      expect(mail.notificarPedido).toHaveBeenCalledWith('pedido-1');
      expect(result).toEqual({
        pedidoId: 'pedido-1',
        estado: EstadoPedido.PAGADO,
        estadoPago: 'approved',
      });
    });

    it('is idempotent: a second approved notice does not update again', async () => {
      prisma.pedido.findUnique.mockResolvedValue(
        pedidoBase({
          estado: EstadoPedido.PAGADO,
          mpPaymentId: '123',
        }),
      );
      paymentGet.mockResolvedValue({
        id: 123,
        status: 'approved',
        external_reference: 'pedido-1',
        transaction_amount: 100,
      });

      await service.sincronizarPago('123', 'usuario-1');

      expect(prisma.pedido.updateMany).not.toHaveBeenCalled();
      expect(mail.notificarPedido).not.toHaveBeenCalled();
    });

    it('is a no-op for a repeated payment on a cancelled order (no new review)', async () => {
      prisma.pedido.findUnique.mockResolvedValue(
        pedidoBase({
          estado: EstadoPedido.CANCELADO,
          mpPaymentId: '123',
          revisionPago: 'revisión original',
        }),
      );
      paymentGet.mockResolvedValue({
        id: 123,
        status: 'approved',
        external_reference: 'pedido-1',
        transaction_amount: 100,
      });

      await service.sincronizarPago('123', 'usuario-1');

      expect(prisma.pedido.updateMany).not.toHaveBeenCalled();
    });

    it('does not mark as paid when the amount is different', async () => {
      prisma.pedido.findUnique
        .mockResolvedValueOnce(pedidoBase())
        .mockResolvedValueOnce(pedidoBase());
      paymentGet.mockResolvedValue({
        id: 123,
        status: 'approved',
        external_reference: 'pedido-1',
        transaction_amount: 50,
      });

      await service.sincronizarPago('123', 'usuario-1');

      const data = (
        prisma.pedido.updateMany.mock.calls[0][0] as {
          data: {
            estado?: EstadoPedido;
            mpPaymentId?: string;
            revisionPago?: string;
          };
        }
      ).data;
      expect(data.estado).toBeUndefined();
      expect(data.mpPaymentId).toBe('123');
      expect(data.revisionPago).toContain('esperaba $100');
    });

    it('never marks a cancelled order as paid and leaves a manual-review note', async () => {
      prisma.pedido.findUnique
        .mockResolvedValueOnce(pedidoBase({ estado: EstadoPedido.CANCELADO }))
        .mockResolvedValueOnce(pedidoBase({ estado: EstadoPedido.CANCELADO }));
      paymentGet.mockResolvedValue({
        id: 123,
        status: 'approved',
        external_reference: 'pedido-1',
        transaction_amount: 100,
      });

      await service.sincronizarPago('123', 'usuario-1');

      const data = (
        prisma.pedido.updateMany.mock.calls[0][0] as {
          data: {
            estado?: EstadoPedido;
            mpPaymentId?: string;
            revisionPago?: string;
          };
        }
      ).data;
      expect(data.estado).toBeUndefined();
      expect(data.mpPaymentId).toBe('123');
      expect(data.revisionPago).toContain('CANCELADO');
      expect(data.revisionPago).toContain('reembolso manual');
      expect(prisma.talleProducto.updateMany).not.toHaveBeenCalled();
    });

    it('records an extra payment on an already paid order', async () => {
      prisma.pedido.findUnique.mockResolvedValue(
        pedidoBase({ estado: EstadoPedido.PAGADO, mpPaymentId: 'pago-1' }),
      );
      paymentGet.mockResolvedValue({
        id: 999,
        status: 'approved',
        external_reference: 'pedido-1',
        transaction_amount: 100,
      });

      await service.sincronizarPago('999', 'usuario-1');

      const data = (
        prisma.pedido.updateMany.mock.calls[0][0] as {
          data: { revisionPago?: string };
        }
      ).data;
      expect(data.revisionPago).toContain('duplicado');
    });

    it('leaves a review if the order is cancelled while the payment is applied', async () => {
      prisma.pedido.findUnique
        .mockResolvedValueOnce(pedidoBase())
        .mockResolvedValue(pedidoBase({ estado: EstadoPedido.CANCELADO }));
      prisma.pedido.updateMany.mockResolvedValueOnce({ count: 0 });
      paymentGet.mockResolvedValue({
        id: 123, status: 'approved', external_reference: 'pedido-1', transaction_amount: 100,
      });

      await service.sincronizarPago('123');

      expect(prisma.pedido.updateMany).toHaveBeenLastCalledWith({
        where: { id: 'pedido-1', estado: EstadoPedido.CANCELADO },
        data: expect.objectContaining({
          mpPaymentId: '123',
          revisionPago: expect.stringContaining('reembolso manual'),
        }),
      });
    });

    it('rejects a missing payment id with 400', async () => {
      await expect(service.sincronizarPago('   ')).rejects.toThrow(
        BadRequestException,
      );
      expect(paymentGet).not.toHaveBeenCalled();
    });

    it('maps a non-existent payment to 404', async () => {
      paymentGet.mockRejectedValue({ status: 404 });

      await expect(service.sincronizarPago('404')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('returns 503 when the token is missing', async () => {
      process.env.MP_ACCESS_TOKEN = '';

      await expect(service.sincronizarPago('123')).rejects.toThrow(
        ServiceUnavailableException,
      );
    });

    it('hides the payment of another user', async () => {
      prisma.pedido.findUnique.mockResolvedValue(
        pedidoBase({ usuarioId: 'otro-usuario' }),
      );
      paymentGet.mockResolvedValue({
        id: 123,
        status: 'approved',
        external_reference: 'pedido-1',
        transaction_amount: 100,
      });

      await expect(
        service.sincronizarPago('123', 'usuario-1'),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.pedido.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('validarFirmaWebhook', () => {
    it('omits validation when MP_WEBHOOK_SECRET is missing', () => {
      expect(() =>
        service.validarFirmaWebhook(undefined, undefined, '123'),
      ).not.toThrow();
    });

    it('accepts a valid x-signature', () => {
      process.env.MP_WEBHOOK_SECRET = 'secreto';
      const ts = '1700000000';
      const v1 = createHmac('sha256', 'secreto')
        .update(`id:123;request-id:req-1;ts:${ts};`)
        .digest('hex');

      expect(() =>
        service.validarFirmaWebhook(`ts=${ts},v1=${v1}`, 'req-1', '123'),
      ).not.toThrow();
    });

    it('rejects an invalid x-signature with 401', () => {
      process.env.MP_WEBHOOK_SECRET = 'secreto';

      expect(() =>
        service.validarFirmaWebhook('ts=1,v1=deadbeef', 'req-1', '123'),
      ).toThrow(UnauthorizedException);
    });

    it('rejects a missing signature when a secret is configured', () => {
      process.env.MP_WEBHOOK_SECRET = 'secreto';

      expect(() =>
        service.validarFirmaWebhook(undefined, 'req-1', '123'),
      ).toThrow(UnauthorizedException);
    });
  });

  describe('procesarNotificacion', () => {
    it('ignores notices that are not payment notifications', async () => {
      await service.procesarNotificacion('merchant_order', '123');
      await service.procesarNotificacion('payment', undefined);

      expect(paymentGet).not.toHaveBeenCalled();
    });

    it('propagates failures so Mercado Pago retries', async () => {
      paymentGet.mockRejectedValue(new Error('MP caído'));

      await expect(
        service.procesarNotificacion('payment', '123'),
      ).rejects.toThrow(BadGatewayException);
    });

    it('accepts notices of unknown payments: retrying does not help', async () => {
      paymentGet.mockRejectedValue({ status: 404 });

      await expect(
        service.procesarNotificacion('payment', '123'),
      ).resolves.toBeUndefined();
    });
  });

  describe('conciliarPendientes', () => {
    const hace = (horas: number) => new Date(Date.now() - horas * 60 * 60_000);
    const cancelacion = expect.objectContaining({ data: { estado: EstadoPedido.CANCELADO } });

    function pendiente(horas: number) {
      const pedido = pedidoBase({
        mpPreferenceId: 'pref-1',
        mpPreferenceExpiresAt: hace(horas),
        createdAt: hace(horas + 1),
      });
      prisma.pedido.findMany.mockResolvedValue([pedido]);
      prisma.pedido.findUnique.mockResolvedValue(pedido);
    }

    it('cancels an abandoned order and restores its stock', async () => {
      pendiente(25);
      paymentSearch.mockResolvedValue({
        results: [{ id: 1, status: 'rejected', external_reference: 'pedido-1' }],
      });

      await service.conciliarPendientes();

      expect(prisma.pedido.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'pedido-1',
          estado: EstadoPedido.PENDIENTE,
          mpPaymentId: null,
          mpPreferenceId: 'pref-1',
        },
        data: { estado: EstadoPedido.CANCELADO },
      });
      expect(prisma.talleProducto.updateMany).toHaveBeenCalledWith({
        where: { id: 'talle-1' },
        data: { stock: { increment: 2 } },
      });
    });

    it('keeps the order during the 24 hours after the link expires', async () => {
      pendiente(23);
      await service.conciliarPendientes();
      expect(prisma.pedido.updateMany).not.toHaveBeenCalled();
    });

    it('recovers an approved payment whose notice was lost', async () => {
      pendiente(25);
      paymentSearch.mockResolvedValue({
        results: [
          { id: 7, status: 'approved', external_reference: 'pedido-1', transaction_amount: 100 },
        ],
      });

      await service.conciliarPendientes();

      expect(prisma.pedido.updateMany).toHaveBeenCalledWith({
        where: { id: 'pedido-1', estado: EstadoPedido.PENDIENTE },
        data: { estado: EstadoPedido.PAGADO, mpPaymentId: '7' },
      });
      expect(prisma.pedido.updateMany).not.toHaveBeenCalledWith(cancelacion);
    });

    it.each(['pending', 'in_process', 'authorized', 'in_mediation'])(
      'does not cancel with a payment in %s',
      async (status) => {
        pendiente(100);
        paymentSearch.mockResolvedValue({
          results: [{ id: 1, status, external_reference: 'pedido-1' }],
        });
        await service.conciliarPendientes();
        expect(prisma.pedido.updateMany).not.toHaveBeenCalled();
      },
    );

    it('ignores payments from another order', async () => {
      pendiente(23);
      paymentSearch.mockResolvedValue({
        results: [
          { id: 7, status: 'approved', external_reference: 'otro', transaction_amount: 100 },
        ],
      });
      await service.conciliarPendientes();
      expect(prisma.pedido.updateMany).not.toHaveBeenCalled();
    });

    it('does not cancel when Mercado Pago cannot be consulted', async () => {
      pendiente(100);
      paymentSearch.mockRejectedValueOnce(new Error('MP caído'));
      await service.conciliarPendientes();
      paymentSearch.mockResolvedValueOnce({});
      await service.conciliarPendientes();
      expect(prisma.pedido.updateMany).not.toHaveBeenCalled();
    });

    it('does nothing without a Mercado Pago token', async () => {
      process.env.MP_ACCESS_TOKEN = '';
      await service.conciliarPendientes();
      expect(prisma.pedido.findMany).not.toHaveBeenCalled();
    });
  });

  describe('expirarPreferencia', () => {
    it('is best-effort: a Mercado Pago error does not break the cancellation', async () => {
      preferenceUpdate.mockRejectedValue(new Error('MP caído'));

      await expect(
        service.expirarPreferencia('pref-1', 'pedido cancelado'),
      ).resolves.toBeUndefined();
      expect(preferenceUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'pref-1',
          updatePreferenceRequest: expect.objectContaining({ expires: true }),
        }),
      );
    });

    it('does nothing but log when the token is missing', async () => {
      process.env.MP_ACCESS_TOKEN = '';

      await expect(
        service.expirarPreferencia('pref-1', 'pedido cancelado'),
      ).resolves.toBeUndefined();
      expect(preferenceUpdate).not.toHaveBeenCalled();
    });
  });
});

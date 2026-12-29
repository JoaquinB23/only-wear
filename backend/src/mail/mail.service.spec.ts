import {
  BadGatewayException,
  ConflictException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { jest } from '@jest/globals';
import { EstadoPedido, MetodoPago, Prisma, Talle, TipoEntrega } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { MailService } from './mail.service';
import { armarMailPedido, type PedidoMail } from './plantilla-pedido';

function pedido(overrides: Partial<PedidoMail> = {}): PedidoMail {
  return {
    id: '12345678-aaaa',
    estado: EstadoPedido.EN_PRODUCCION,
    metodoPago: MetodoPago.MERCADO_PAGO,
    tipoEntrega: TipoEntrega.ENVIO_EN_EL_DIA,
    direccionEntrega: 'Calle 1, Resistencia',
    total: new Prisma.Decimal(49000),
    usuario: { email: 'cliente@example.com', nombre: 'Ana <b>' },
    items: [
      {
        cantidad: 2,
        precioUnitario: new Prisma.Decimal(12000),
        talleProducto: { talle: Talle.M, producto: { nombre: 'Remera Vintage' } },
        disenioPersonalizado: null,
      },
      {
        cantidad: 1,
        precioUnitario: new Prisma.Decimal(25000),
        talleProducto: null,
        disenioPersonalizado: { talle: Talle.L, color: 'Negro' },
      },
    ],
    ...overrides,
  } as unknown as PedidoMail;
}

describe('armarMailPedido', () => {
  const armar = (overrides?: Partial<PedidoMail>) =>
    armarMailPedido(pedido(overrides), 'https://tienda.example')!;

  it('includes the order detail and escapes customer text', () => {
    const mail = armar();
    expect(mail.asunto).toBe('Tu pedido está en producción · #12345678');
    expect(mail.texto).toContain('2 × Remera Vintage, talle M');
    expect(mail.texto).toContain('Remera personalizada, talle L, color Negro');
    expect(mail.texto).toMatch(/Total: \$\s49\.000/);
    expect(mail.html).toContain('https://tienda.example/mis-pedidos');
    expect(mail.html).toContain('Ana &lt;b&gt;');
    expect(mail.html).not.toContain('Ana <b>');
  });

  it('adapts the text to the payment and delivery methods', () => {
    expect(armar({ estado: EstadoPedido.PENDIENTE }).texto).toContain('Falta el pago');
    expect(
      armar({ estado: EstadoPedido.PENDIENTE, metodoPago: MetodoPago.EFECTIVO }).texto,
    ).toContain('pago en efectivo');
    expect(armar({ estado: EstadoPedido.ENVIADO }).asunto).toContain('en camino');
    expect(
      armar({ estado: EstadoPedido.ENVIADO, tipoEntrega: TipoEntrega.ENCUENTRO_LOCAL }).asunto,
    ).toContain('está listo');
  });
});

describe('MailService', () => {
  const prisma = { pedido: { findUnique: jest.fn(), updateMany: jest.fn() } };
  const fetchMock = jest.fn<typeof fetch>();
  const fetchOriginal = globalThis.fetch;
  const envOriginal = { ...process.env };
  let service: MailService;

  beforeEach(() => {
    jest.resetAllMocks();
    globalThis.fetch = fetchMock;
    process.env.RESEND_API_KEY = 'clave';
    process.env.MAIL_FROM = 'Only Wear <pedidos@example.com>';
    delete process.env.MAIL_REPLY_TO;
    prisma.pedido.findUnique.mockResolvedValue(pedido());
    service = new MailService(prisma as unknown as PrismaService);
  });

  afterAll(() => {
    globalThis.fetch = fetchOriginal;
    process.env = envOriginal;
  });

  it('sends the mail of the current state and records it', async () => {
    process.env.MAIL_REPLY_TO = 'dueno@example.com';
    fetchMock.mockResolvedValue(new Response('{"id":"1"}'));

    await service.enviarMailPedido('12345678-aaaa');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect(JSON.parse(init!.body as string)).toMatchObject({
      from: 'Only Wear <pedidos@example.com>',
      to: ['cliente@example.com'],
      reply_to: 'dueno@example.com',
    });
    expect(prisma.pedido.updateMany).toHaveBeenCalledWith({
      where: { id: '12345678-aaaa', estado: EstadoPedido.EN_PRODUCCION },
      data: { ultimoMailEstado: EstadoPedido.EN_PRODUCCION },
    });
  });

  it('does not record a rejected mail, and the automatic notice never throws', async () => {
    fetchMock.mockImplementation(async () => new Response('dominio sin verificar', { status: 403 }));

    await expect(service.enviarMailPedido('x')).rejects.toThrow(BadGatewayException);
    await expect(service.notificarPedido('x')).resolves.toBeUndefined();
    expect(prisma.pedido.updateMany).not.toHaveBeenCalled();
  });

  it('reports missing configuration and cancelled orders without calling Resend', async () => {
    delete process.env.RESEND_API_KEY;
    await expect(service.enviarMailPedido('x')).rejects.toThrow(ServiceUnavailableException);

    prisma.pedido.findUnique.mockResolvedValue(pedido({ estado: EstadoPedido.CANCELADO }));
    await expect(service.enviarMailPedido('x')).rejects.toThrow(ConflictException);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

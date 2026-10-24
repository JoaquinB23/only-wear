import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { EstadoPedido, MetodoPago } from '@prisma/client';
import { MercadoPagoConfig, Payment, Preference } from 'mercadopago';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private mpClient?: MercadoPagoConfig;

  constructor(private readonly prisma: PrismaService) {}

  // Se crea recién al usarlo: así el backend arranca aunque MP_ACCESS_TOKEN esté vacío
  private get mp(): MercadoPagoConfig {
    if (!this.mpClient) {
      const accessToken = process.env.MP_ACCESS_TOKEN;
      if (!accessToken) {
        throw new InternalServerErrorException('Mercado Pago no está configurado (falta MP_ACCESS_TOKEN)');
      }
      this.mpClient = new MercadoPagoConfig({ accessToken });
    }
    return this.mpClient;
  }

  async crearPreferencia(usuarioId: string, pedidoId: string) {
    const pedido = await this.prisma.pedido.findUnique({
      where: { id: pedidoId },
      include: { items: true },
    });
    if (!pedido || pedido.usuarioId !== usuarioId) {
      throw new NotFoundException('Pedido no encontrado');
    }
    if (pedido.metodoPago !== MetodoPago.MERCADO_PAGO) {
      throw new BadRequestException('Este pedido no se paga con Mercado Pago');
    }
    if (pedido.estado !== EstadoPedido.PENDIENTE) {
      throw new BadRequestException('El pedido ya no admite pago');
    }

    // Nombres legibles para el checkout de Mercado Pago
    const talleIds = pedido.items
      .map((i) => i.talleProductoId)
      .filter((id): id is string => !!id);
    const talles = await this.prisma.talleProducto.findMany({
      where: { id: { in: talleIds } },
      include: { producto: true },
    });
    const talleporId = new Map(talles.map((t) => [t.id, t]));

    const items = pedido.items.map((i) => {
      const talle = i.talleProductoId ? talleporId.get(i.talleProductoId) : undefined;
      return {
        id: i.id,
        title: talle ? `${talle.producto.nombre} - Talle ${talle.talle}` : 'Remera personalizada',
        quantity: i.cantidad,
        unit_price: i.precioUnitario.toNumber(), // precio guardado en el pedido, no el del cliente
        currency_id: 'ARS',
      };
    });

    const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:3000';
    const apiPublicUrl = process.env.API_PUBLIC_URL; // solo hace falta para recibir el webhook

    const preferencia = await new Preference(this.mp).create({
      body: {
        items,
        external_reference: pedido.id, // así sabemos qué pedido se pagó
        back_urls: {
          success: `${frontendUrl}/checkout/resultado`,
          failure: `${frontendUrl}/checkout/resultado`,
          pending: `${frontendUrl}/checkout/resultado`,
        },
        ...(apiPublicUrl ? { notification_url: `${apiPublicUrl}/payments/webhook` } : {}),
      },
    });

    return {
      pedidoId: pedido.id,
      preferenceId: preferencia.id,
      initPoint: preferencia.init_point,
      sandboxInitPoint: preferencia.sandbox_init_point,
    };
  }

  // Lo llama el webhook. Nunca lanza error: Mercado Pago solo necesita un 200.
  async procesarNotificacion(tipo?: string, paymentId?: string) {
    if (tipo !== 'payment' || !paymentId) return; // ignoramos otros tipos de aviso
    try {
      await this.sincronizarPago(paymentId);
    } catch (error) {
      this.logger.error(`No se pudo procesar el pago ${paymentId}: ${(error as Error).message}`);
    }
  }

  // Consulta el pago directamente a Mercado Pago (no confiamos en lo que llega por el webhook
  // ni en lo que manda el cliente) y, si está aprobado, pasa el pedido a PAGADO.
  async sincronizarPago(paymentId: string, usuarioId?: string) {
    const pago = await new Payment(this.mp).get({ id: paymentId });

    const pedidoId = pago.external_reference;
    if (!pedidoId) throw new NotFoundException('El pago no tiene un pedido asociado');

    const pedido = await this.prisma.pedido.findUnique({ where: { id: pedidoId } });
    if (!pedido || (usuarioId && pedido.usuarioId !== usuarioId)) {
      throw new NotFoundException('Pedido no encontrado');
    }

    if (pago.status === 'approved' && pedido.estado === EstadoPedido.PENDIENTE) {
      const diferencia = Math.abs((pago.transaction_amount ?? 0) - pedido.total.toNumber());
      if (diferencia > 0.01) {
        this.logger.error(`Monto distinto en pedido ${pedido.id}: pagado ${pago.transaction_amount}, esperado ${pedido.total}`);
      } else {
        // updateMany con estado PENDIENTE: si llegan dos avisos a la vez, solo uno actualiza
        await this.prisma.pedido.updateMany({
          where: { id: pedido.id, estado: EstadoPedido.PENDIENTE },
          data: { estado: EstadoPedido.PAGADO, mpPaymentId: String(pago.id) },
        });
      }
    }

    const actualizado = await this.prisma.pedido.findUnique({ where: { id: pedido.id } });
    return { pedidoId: pedido.id, estado: actualizado?.estado, estadoPago: pago.status };
  }
}
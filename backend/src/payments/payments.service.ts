import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { EstadoPedido, MetodoPago } from '@prisma/client';
import { MercadoPagoConfig, Payment, Preference } from 'mercadopago';
import type { PreferenceRequest } from 'mercadopago/dist/clients/preference/commonTypes';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { restaurarStock } from '../orders/order-stock';

const DEFAULT_PREFERENCE_TTL_MINUTES = 30;
const MAX_PREFERENCE_TTL_MINUTES = 24 * 60;
const MP_TIMEOUT_MS = 10_000;
// Tiempo que un pedido sin pagar conserva el stock después de vencer su link.
const HORAS_RESERVA = 24;
const MAX_PEDIDOS_POR_REPASO = 50;
// Con cualquier otro estado el pago todavía puede acreditarse.
const ESTADOS_PAGO_CERRADO = ['rejected', 'cancelled', 'refunded', 'charged_back'];

interface PagoMp {
  id?: number | string;
  status?: string;
  external_reference?: string | null;
  transaction_amount?: number;
}

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private mpClient?: MercadoPagoConfig;
  private avisoFirmaSinSecret = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  // Se crea recién al usarlo: así el backend arranca aunque MP_ACCESS_TOKEN esté vacío.
  private get mp(): MercadoPagoConfig {
    if (!this.mpClient) {
      const accessToken = process.env.MP_ACCESS_TOKEN;
      if (!accessToken) {
        throw new ServiceUnavailableException(
          'Mercado Pago no está configurado (falta MP_ACCESS_TOKEN)',
        );
      }
      this.mpClient = new MercadoPagoConfig({
        accessToken,
        options: { timeout: MP_TIMEOUT_MS },
      });
    }
    return this.mpClient;
  }

  private get ttlMinutos(): number {
    const configurado = Number(process.env.MP_PREFERENCE_TTL_MINUTES);
    if (!Number.isFinite(configurado) || configurado <= 0) {
      return DEFAULT_PREFERENCE_TTL_MINUTES;
    }
    return Math.min(Math.trunc(configurado), MAX_PREFERENCE_TTL_MINUTES);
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

    // Si había una preferencia anterior, se vence antes de emitir otra:
    // así no quedan links de pago activos en paralelo.
    if (pedido.mpPreferenceId) {
      const situacion = await this.revisarPagosDelPedido(pedido.id);
      if (situacion === 'aprobado') {
        throw new ConflictException('Ya recibimos un pago de este pedido. Actualizá la página para ver su estado.');
      }
      if (situacion === 'en_proceso') {
        throw new ConflictException(
          'Tu pago anterior todavía se está procesando. Esperá la confirmación antes de volver a pagar.',
        );
      }
      await this.expirarPreferencia(pedido.mpPreferenceId, 'reemplazo por reintento');
    }

    // Nombres legibles para el checkout de Mercado Pago
    const talleIds = pedido.items
      .map((i) => i.talleProductoId)
      .filter((id): id is string => !!id);
    const talles = await this.prisma.talleProducto.findMany({
      where: { id: { in: talleIds } },
      include: { producto: true },
    });
    const tallePorId = new Map(talles.map((t) => [t.id, t]));

    const items = pedido.items.map((i) => {
      const talle = i.talleProductoId ? tallePorId.get(i.talleProductoId) : undefined;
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
    const destino = new URL("/checkout/resultado", frontendUrl);
    const retorno = destino.protocol === "http:" && apiPublicUrl?.startsWith("https://")
      ? new URL("/payments/retorno", apiPublicUrl) : destino;
    retorno.searchParams.set("pedido", pedido.id);
    const desde = new Date();
    const hasta = new Date(desde.getTime() + this.ttlMinutos * 60_000);

    let preferencia: Awaited<ReturnType<InstanceType<typeof Preference>['create']>>;
    try {
      preferencia = await new Preference(this.mp).create({
        body: {
          items,
          external_reference: pedido.id, // así sabemos qué pedido se pagó
          expires: true,
          expiration_date_from: desde.toISOString(),
          expiration_date_to: hasta.toISOString(),
          ...(retorno.protocol === "https:" && { auto_return: "approved" as const }),
          back_urls: {
            success: retorno.href,
            failure: retorno.href,
            pending: retorno.href,
          },
          ...(apiPublicUrl ? { notification_url: `${apiPublicUrl}/payments/webhook` } : {}),
        },
      });
    } catch (error) {
      // Pedido huérfano: se creó con stock reservado pero el pago nunca pudo iniciarse.
      // Se cancela y se devuelve el stock para no bloquearlo indefinidamente.
      await this.cancelarPedidoHuerfano(pedido.id, error);
      if (error instanceof ServiceUnavailableException) throw error;
      throw new BadGatewayException(
        'No se pudo iniciar el pago en Mercado Pago. El pedido quedó cancelado y el stock se liberó; volvé a intentarlo.',
      );
    }

    if (!preferencia.id) {
      await this.cancelarPedidoHuerfano(pedido.id, new Error('Mercado Pago no devolvió preference.id'));
      throw new BadGatewayException(
        'Mercado Pago no devolvió un link de pago. El pedido quedó cancelado y el stock se liberó.',
      );
    }

    // updateMany condicional: si el pedido se canceló mientras se creaba la preferencia,
    // el link recién creado se vence y no se devuelve.
    const guardado = await this.prisma.pedido.updateMany({
      where: { id: pedido.id, estado: EstadoPedido.PENDIENTE },
      data: {
        mpPreferenceId: preferencia.id,
        mpPreferenceExpiresAt: hasta,
      },
    });

    if (guardado.count === 0) {
      await this.expirarPreferencia(preferencia.id, 'el pedido dejó de estar pendiente');
      throw new ConflictException(
        'El pedido cambió de estado mientras se iniciaba el pago. Recargalo e intentá de nuevo.',
      );
    }

    // Solo con el primer link: un reintento de pago no repite el mail.
    if (!pedido.mpPreferenceId) void this.mail.notificarPedido(pedido.id);

    return {
      pedidoId: pedido.id,
      preferenceId: preferencia.id,
      initPoint: preferencia.init_point,
      sandboxInitPoint: preferencia.sandbox_init_point,
      expiresAt: hasta.toISOString(),
    };
  }

  /**
   * Vence una preferencia en Mercado Pago. Es best-effort: si MP no responde o
   * falta el token, se loguea y la cancelación del pedido igual se completa.
   * El webhook y la expiración original quedan como segunda barrera.
   */
  async expirarPreferencia(preferenceId: string, motivo: string): Promise<void> {
    try {
      const ahora = new Date();
      await new Preference(this.mp).update({
        id: preferenceId,
        // El SDK reutiliza el tipo de creación y marca `items` como obligatorio,
        // pero Mercado Pago acepta una actualización parcial de la expiración.
        updatePreferenceRequest: {
          expires: true,
          expiration_date_from: new Date(ahora.getTime() - 60_000).toISOString(),
          expiration_date_to: ahora.toISOString(),
        } as PreferenceRequest,
      });
      this.logger.log(`Preferencia ${preferenceId} vencida (${motivo}).`);
    } catch (error) {
      this.logger.warn(
        `No se pudo vencer la preferencia ${preferenceId} (${motivo}): ${(error as Error).message}`,
      );
    }
  }

  /**
   * Repasa los pedidos de Mercado Pago sin pagar. Recupera los pagos aprobados
   * cuyo aviso se perdió y cancela los abandonados para liberar su stock.
   * Si no se puede consultar el pago, el pedido queda como está.
   */
  async conciliarPendientes(): Promise<void> {
    if (!process.env.MP_ACCESS_TOKEN) return;

    const pendientes = await this.prisma.pedido.findMany({
      where: {
        estado: EstadoPedido.PENDIENTE,
        metodoPago: MetodoPago.MERCADO_PAGO,
        mpPaymentId: null,
      },
      orderBy: { createdAt: 'asc' },
      take: MAX_PEDIDOS_POR_REPASO,
    });
    const limite = Date.now() - HORAS_RESERVA * 60 * 60_000;

    for (const pedido of pendientes) {
      try {
        const situacion = await this.revisarPagosDelPedido(pedido.id);
        const vencimiento = pedido.mpPreferenceExpiresAt ?? pedido.createdAt;
        if (situacion !== 'sin_pago' || vencimiento.getTime() > limite) continue;

        // La preferencia en el where evita cancelar si el cliente acaba de reintentar.
        if (await this.cancelarSinPago(pedido.id, { mpPreferenceId: pedido.mpPreferenceId })) {
          this.logger.log(`Pedido ${pedido.id} vencido sin pago: se canceló y se liberó el stock.`);
        }
      } catch (error) {
        this.logger.warn(`No se pudo conciliar el pedido ${pedido.id}: ${(error as Error).message}`);
      }
    }
  }

  /** Busca en Mercado Pago los pagos del pedido y registra los aprobados. */
  private async revisarPagosDelPedido(
    pedidoId: string,
  ): Promise<'aprobado' | 'en_proceso' | 'sin_pago'> {
    let pagos: PagoMp[];
    try {
      const respuesta = await new Payment(this.mp).search({
        options: { external_reference: pedidoId },
      });
      if (!Array.isArray(respuesta.results)) throw new Error('respuesta sin resultados');
      // Se vuelve a filtrar: nunca se aplica a un pedido el pago de otro.
      pagos = respuesta.results.filter((pago) => pago.external_reference === pedidoId);
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      this.logger.error(`Error buscando pagos del pedido ${pedidoId}: ${(error as Error).message}`);
      throw new BadGatewayException('No se pudo consultar el pago en Mercado Pago. Intentá de nuevo en unos minutos.');
    }

    const aprobados = pagos.filter((pago) => pago.status === 'approved');
    for (const pago of aprobados) {
      const pedido = await this.prisma.pedido.findUnique({ where: { id: pedidoId } });
      if (pedido) await this.registrarPagoAprobado(pedido, pago);
    }
    if (aprobados.length > 0) return 'aprobado';

    return pagos.some((pago) => !ESTADOS_PAGO_CERRADO.includes(pago.status ?? ''))
      ? 'en_proceso'
      : 'sin_pago';
  }

  /** Cancela un pedido pendiente sin pago y devuelve su stock, una sola vez. */
  private cancelarSinPago(
    pedidoId: string,
    condicion: { mpPreferenceId?: string | null } = {},
  ): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const pedido = await tx.pedido.findUnique({
        where: { id: pedidoId },
        include: { items: true },
      });
      if (!pedido || pedido.estado !== EstadoPedido.PENDIENTE || pedido.mpPaymentId) {
        return false;
      }

      const cancelado = await tx.pedido.updateMany({
        where: { id: pedidoId, estado: EstadoPedido.PENDIENTE, mpPaymentId: null, ...condicion },
        data: { estado: EstadoPedido.CANCELADO },
      });
      if (cancelado.count === 0) return false;

      await restaurarStock(tx, pedido.items);
      return true;
    });
  }

  /** Cancela el pedido recién creado y devuelve su stock (limpieza de huérfanos). */
  private async cancelarPedidoHuerfano(pedidoId: string, causa: unknown): Promise<void> {
    const motivo = causa instanceof Error ? causa.message : String(causa);
    this.logger.error(
      `No se pudo crear la preferencia para el pedido ${pedidoId}: ${motivo}. Se cancela y restaura el stock.`,
    );

    try {
      await this.cancelarSinPago(pedidoId);
    } catch (error) {
      this.logger.error(
        `No se pudo cancelar el pedido huérfano ${pedidoId}: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Valida el header `x-signature` de Mercado Pago con el manifest oficial:
   * `id:{data.id};request-id:{x-request-id};ts:{ts};` + HMAC SHA256.
   * Sin MP_WEBHOOK_SECRET no se puede validar: se omite y queda documentado
   * como pendiente. Con secret configurado, una firma ausente o inválida
   * se rechaza con 401.
   */
  validarFirmaWebhook(
    signature: string | undefined,
    requestId: string | undefined,
    dataId: string | undefined,
  ): void {
    const secret = process.env.MP_WEBHOOK_SECRET;
    if (!secret) {
      if (!this.avisoFirmaSinSecret) {
        this.avisoFirmaSinSecret = true;
        this.logger.warn(
          'MP_WEBHOOK_SECRET no configurado: el webhook no valida x-signature (pendiente).',
        );
      }
      return;
    }

    const partes = new Map(
      (signature ?? '')
        .split(',')
        .map((parte) => {
          const [clave, ...valor] = parte.trim().split('=');
          return [clave, valor.join('=')] as const;
        })
        .filter(([clave]) => clave.length > 0),
    );
    const ts = partes.get('ts');
    const v1 = partes.get('v1');

    if (!dataId || !ts || !v1) {
      throw new UnauthorizedException('Firma del webhook inválida');
    }

    const manifest = `id:${dataId};request-id:${requestId ?? ''};ts:${ts};`;
    const esperada = createHmac('sha256', secret).update(manifest).digest('hex');
    const recibida = Buffer.from(v1, 'hex');
    const calculada = Buffer.from(esperada, 'hex');

    if (
      recibida.length !== calculada.length ||
      !timingSafeEqual(recibida, calculada)
    ) {
      throw new UnauthorizedException('Firma del webhook inválida');
    }
  }

  // Lo llama el webhook. Los errores se propagan para que Mercado Pago reintente,
  // salvo los avisos sin pago o pedido conocido: repetirlos no cambia nada.
  async procesarNotificacion(tipo?: string, paymentId?: string) {
    if (tipo !== 'payment' || !paymentId) return; // ignoramos otros tipos de aviso
    try {
      await this.sincronizarPago(paymentId);
    } catch (error) {
      this.logger.error(`No se pudo procesar el pago ${paymentId}: ${(error as Error).message}`);
      if (!(error instanceof NotFoundException)) throw error;
    }
  }

  // Consulta el pago directamente a Mercado Pago (no confiamos en lo que llega por el webhook
  // ni en lo que manda el cliente) y, si está aprobado, pasa el pedido a PAGADO.
  async sincronizarPago(paymentId: string, usuarioId?: string) {
    if (!paymentId?.trim()) {
      throw new BadRequestException('Falta el identificador del pago');
    }

    const pago = await this.obtenerPago(paymentId.trim());

    const pedidoId = pago.external_reference;
    if (!pedidoId) throw new NotFoundException('El pago no tiene un pedido asociado');

    const pedido = await this.prisma.pedido.findUnique({ where: { id: pedidoId } });
    if (!pedido || (usuarioId && pedido.usuarioId !== usuarioId)) {
      throw new NotFoundException('Pedido no encontrado');
    }

    if (pago.status === 'approved') {
      await this.registrarPagoAprobado(pedido, pago);
    }

    const actualizado = await this.prisma.pedido.findUnique({ where: { id: pedido.id } });
    return { pedidoId: pedido.id, estado: actualizado?.estado, estadoPago: pago.status };
  }

  private async obtenerPago(paymentId: string): Promise<PagoMp> {
    try {
      return (await new Payment(this.mp).get({ id: paymentId })) as PagoMp;
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;

      const status = (error as { status?: number }).status;
      if (status === 404) {
        throw new NotFoundException(`No existe el pago ${paymentId} en Mercado Pago`);
      }

      this.logger.error(`Error consultando el pago ${paymentId}: ${(error as Error).message}`);
      throw new BadGatewayException('No se pudo consultar el pago en Mercado Pago');
    }
  }

  /**
   * Aplica un pago aprobado. Es idempotente gracias a los updateMany condicionales.
   * Reglas:
   * - CANCELADO: nunca pasa a PAGADO ni toca stock; deja registro para reembolso manual.
   * - Monto distinto: no marca pagado; deja registro para revisión.
   * - PENDIENTE con monto correcto: pasa a PAGADO.
   * - Cualquier otro estado: no retrocede; solo completa/audita el pago.
   */
  private async registrarPagoAprobado(
    pedido: { id: string; estado: EstadoPedido; total: { toNumber(): number }; mpPaymentId: string | null; revisionPago: string | null },
    pago: PagoMp,
  ): Promise<void> {
    const paymentId = String(pago.id ?? '');
    const monto = pago.transaction_amount ?? 0;
    const esperado = pedido.total.toNumber();

    // Misma notificación repetida: ya registramos este pago. No se reescribe
    // el estado ni se agrega una revisión nueva (idempotencia del webhook).
    if (pedido.mpPaymentId === paymentId) return;

    if (pedido.estado === EstadoPedido.CANCELADO) {
      const nota = `Pago ${paymentId} aprobado por $${monto} sobre pedido CANCELADO. Requiere reembolso manual.`;
      this.logger.error(
        `Pedido ${pedido.id} cancelado recibió un pago aprobado (${paymentId}, $${monto}); no se cambia el estado ni el stock.`,
      );
      await this.prisma.pedido.updateMany({
        where: { id: pedido.id, estado: EstadoPedido.CANCELADO },
        data: { mpPaymentId: paymentId, revisionPago: nota, revisionResueltaAt: null },
      });
      return;
    }

    if (Math.abs(monto - esperado) > 0.01) {
      const nota = `Pago ${paymentId} aprobado por $${monto}, pero el pedido esperaba $${esperado}. Requiere revisión manual.`;
      this.logger.error(`Monto distinto en pedido ${pedido.id}: pagado ${monto}, esperado ${esperado}`);
      await this.prisma.pedido.updateMany({
        where: { id: pedido.id, estado: pedido.estado },
        data: { mpPaymentId: paymentId, revisionPago: nota, revisionResueltaAt: null },
      });
      return;
    }

    if (pedido.estado !== EstadoPedido.PENDIENTE) {
      if (pedido.mpPaymentId && pedido.mpPaymentId !== paymentId) {
        const nota = `Pago adicional ${paymentId} aprobado sobre un pedido ya pagado con ${pedido.mpPaymentId}. Revisar posible duplicado y reembolso.`;
        // El mismo aviso repetido no reabre una revisión ya resuelta.
        if (pedido.revisionPago === nota) return;
        this.logger.error(`Pedido ${pedido.id}: ${nota}`);
        await this.prisma.pedido.updateMany({
          where: { id: pedido.id },
          data: { revisionPago: nota, revisionResueltaAt: null },
        });
      } else if (!pedido.mpPaymentId) {
        // Idempotente: el pedido ya avanzó, solo completamos el id del pago.
        await this.prisma.pedido.updateMany({
          where: { id: pedido.id, mpPaymentId: null },
          data: { mpPaymentId: paymentId },
        });
      }
      return;
    }

    // updateMany con estado PENDIENTE: si llegan dos avisos a la vez, solo uno actualiza.
    const pagado = await this.prisma.pedido.updateMany({
      where: { id: pedido.id, estado: EstadoPedido.PENDIENTE },
      data: { estado: EstadoPedido.PAGADO, mpPaymentId: paymentId },
    });
    if (pagado.count > 0) {
      void this.mail.notificarPedido(pedido.id);
      return;
    }

    // El pedido cambió en el medio (por ejemplo, lo cancelaron): se vuelve a leer
    // para que el pago quede registrado según su estado actual.
    const actual = await this.prisma.pedido.findUnique({ where: { id: pedido.id } });
    if (actual && actual.estado !== EstadoPedido.PENDIENTE) {
      await this.registrarPagoAprobado(actual, pago);
    }
  }
}

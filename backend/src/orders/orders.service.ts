import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EstadoPedido, Prisma, Rol } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-request.interface';
import { MailService } from '../mail/mail.service';
import { PaymentsService } from '../payments/payments.service';
import { PrismaService } from '../prisma/prisma.service';
import { restaurarStock } from './order-stock';

const PEDIDO_ITEMS_INCLUDE = {
  items: {
    include: {
      talleProducto: { include: { producto: true } },
      disenioPersonalizado: true,
    },
  },
} satisfies Prisma.PedidoInclude;

@Injectable()
export class OrdersService {
  private readonly allowedTransitions: Record<EstadoPedido, EstadoPedido[]> = {
    [EstadoPedido.PENDIENTE]: [EstadoPedido.PAGADO],
    [EstadoPedido.PAGADO]: [EstadoPedido.EN_PRODUCCION, EstadoPedido.ENVIADO],
    [EstadoPedido.EN_PRODUCCION]: [EstadoPedido.ENVIADO],
    [EstadoPedido.ENVIADO]: [EstadoPedido.ENTREGADO],
    [EstadoPedido.ENTREGADO]: [],
    [EstadoPedido.CANCELADO]: [],
  };

  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    private readonly mail: MailService,
  ) {}

  findAll(estado?: EstadoPedido) {
    return this.prisma.pedido.findMany({
      ...(estado && { where: { estado } }),
      include: { ...PEDIDO_ITEMS_INCLUDE, usuario: { select: { email: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Pedidos del usuario autenticado (HU7). */
  findMine(usuarioId: string) {
    return this.prisma.pedido.findMany({
      where: { usuarioId },
      include: PEDIDO_ITEMS_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const pedido = await this.prisma.pedido.findUnique({
      where: { id },
      include: PEDIDO_ITEMS_INCLUDE,
    });

    if (!pedido) {
      throw new NotFoundException(`No se encontró el pedido ${id}.`);
    }

    return pedido;
  }

  /** Un cliente solo puede ver sus pedidos; el administrador ve cualquiera. */
  async findOneForUser(id: string, requester: AuthenticatedUser) {
    const pedido = await this.findOne(id);

    if (
      pedido.usuarioId !== requester.userId &&
      requester.rol !== Rol.ADMINISTRADOR
    ) {
      throw new ForbiddenException('No tenés acceso a este pedido.');
    }

    return pedido;
  }

  async updateStatus(id: string, nextStatus: EstadoPedido) {
    // Cancelar también devuelve stock: no puede hacerse por este endpoint.
    if (nextStatus === EstadoPedido.CANCELADO) {
      throw new ConflictException(
        'Para cancelar un pedido usá la acción Cancelar pedido (POST /orders/:id/cancel).',
      );
    }

    const pedido = await this.prisma.pedido.findUnique({
      where: { id },
      select: { id: true, estado: true },
    });

    if (!pedido) {
      throw new NotFoundException(`No se encontró el pedido ${id}.`);
    }

    if (pedido.estado === EstadoPedido.CANCELADO) {
      throw new ConflictException(
        'El pedido está cancelado y no admite más cambios de estado.',
      );
    }

    if (pedido.estado === nextStatus) {
      return this.findOne(id);
    }

    if (
      nextStatus === EstadoPedido.ENVIADO &&
      pedido.estado !== EstadoPedido.PAGADO &&
      pedido.estado !== EstadoPedido.EN_PRODUCCION
    ) {
      throw new ConflictException(
        'Un pedido solo puede pasar a ENVIADO desde PAGADO o EN_PRODUCCION.',
      );
    }

    const permitidos = this.allowedTransitions[pedido.estado];
    if (!permitidos.includes(nextStatus)) {
      const detalle = permitidos.length
        ? `Desde ${pedido.estado} solo podés pasar a ${permitidos.join(' o ')}.`
        : `${pedido.estado} es un estado final.`;
      throw new ConflictException(
        `Transición de estado no permitida: ${pedido.estado} → ${nextStatus}. ${detalle}`,
      );
    }

    const result = await this.prisma.pedido.updateMany({
      where: { id, estado: pedido.estado },
      data: { estado: nextStatus },
    });

    if (result.count === 0) {
      throw new ConflictException(
        'El estado del pedido cambió concurrentemente; recargá el pedido e intentá de nuevo.',
      );
    }

    // Se espera el envío para que el panel sepa si el mail salió.
    await this.mail.notificarPedido(id);

    return this.findOne(id);
  }

  /** Reenvía al cliente el mail del estado actual. */
  async reenviarMail(id: string) {
    await this.mail.enviarMailPedido(id);
    return this.findOne(id);
  }

  /** Marca como atendido el pago a revisar. La nota se conserva como historial. */
  async resolverRevision(id: string) {
    const { count } = await this.prisma.pedido.updateMany({
      where: { id, revisionPago: { not: null }, revisionResueltaAt: null },
      data: { revisionResueltaAt: new Date() },
    });
    const pedido = await this.findOne(id);
    if (count === 0) {
      throw new ConflictException('Este pedido no tiene pagos pendientes de revisión.');
    }
    return pedido;
  }

  /**
   * Cancela un pedido pendiente y devuelve el stock de los ítems de catálogo.
   * Solo se permite desde PENDIENTE: si ya se pagó, hace falta un reembolso
   * (fuera del alcance v1). El updateMany condicional evita restaurar dos veces
   * si dos pedidos de cancelación llegan a la vez.
   */
  async cancelar(id: string, requester: AuthenticatedUser) {
    const pedido = await this.prisma.$transaction(async (tx) => {
      const pedido = await tx.pedido.findUnique({
        where: { id },
        include: PEDIDO_ITEMS_INCLUDE,
      });

      if (!pedido) {
        throw new NotFoundException(`No se encontró el pedido ${id}.`);
      }

      if (
        pedido.usuarioId !== requester.userId &&
        requester.rol !== Rol.ADMINISTRADOR
      ) {
        throw new ForbiddenException('No podés cancelar este pedido.');
      }

      if (pedido.estado === EstadoPedido.CANCELADO) {
        throw new ConflictException('El pedido ya está cancelado.');
      }

      if (pedido.estado !== EstadoPedido.PENDIENTE) {
        throw new ConflictException(
          `Solo se pueden cancelar pedidos PENDIENTES. Este pedido está ${pedido.estado}.`,
        );
      }

      const cancelado = await tx.pedido.updateMany({
        where: { id, estado: EstadoPedido.PENDIENTE },
        data: { estado: EstadoPedido.CANCELADO },
      });

      if (cancelado.count === 0) {
        throw new ConflictException(
          'El estado del pedido cambió mientras lo cancelabas; recargalo e intentá de nuevo.',
        );
      }

      await restaurarStock(tx, pedido.items);

      return tx.pedido.findUnique({
        where: { id },
        include: PEDIDO_ITEMS_INCLUDE,
      });
    });

    // Best-effort: si el pedido tenía una preferencia de MP, se vence para que
    // el link no siga usable. Si MP falla, el webhook sigue bloqueando el pago.
    if (pedido?.mpPreferenceId) {
      await this.payments.expirarPreferencia(pedido.mpPreferenceId, 'pedido cancelado');
    }

    return pedido;
  }
}

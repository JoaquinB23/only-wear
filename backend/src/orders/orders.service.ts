import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EstadoPedido, Rol } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-request.interface';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OrdersService {
  private readonly allowedTransitions: Record<EstadoPedido, EstadoPedido[]> = {
    [EstadoPedido.PENDIENTE]: [EstadoPedido.PAGADO],
    [EstadoPedido.PAGADO]: [EstadoPedido.EN_PRODUCCION, EstadoPedido.ENVIADO],
    [EstadoPedido.EN_PRODUCCION]: [EstadoPedido.ENVIADO],
    [EstadoPedido.ENVIADO]: [EstadoPedido.ENTREGADO],
    [EstadoPedido.ENTREGADO]: [],
  };

  constructor(private readonly prisma: PrismaService) {}

  findAll(estado?: EstadoPedido) {
    // TODO(orders/cart): ItemPedido IDs remain scalar references until their relations are coordinated.
    return this.prisma.pedido.findMany({
      ...(estado && { where: { estado } }),
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Pedidos del usuario autenticado (HU7). */
  findMine(usuarioId: string) {
    return this.prisma.pedido.findMany({
      where: { usuarioId },
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    // TODO(orders/cart): ItemPedido IDs remain scalar references until their relations are coordinated.
    const pedido = await this.prisma.pedido.findUnique({
      where: { id },
      include: { items: true },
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
    const pedido = await this.prisma.pedido.findUnique({
      where: { id },
      select: { id: true, estado: true },
    });

    if (!pedido) {
      throw new NotFoundException(`No se encontró el pedido ${id}.`);
    }

    if (pedido.estado === nextStatus) {
      return this.findOne(id);
    }

    if (
      nextStatus === EstadoPedido.ENVIADO &&
      pedido.estado !== EstadoPedido.PAGADO &&
      pedido.estado !== EstadoPedido.EN_PRODUCCION
    ) {
      throw new BadRequestException(
        'Un pedido solo puede pasar a ENVIADO desde PAGADO o EN_PRODUCCION.',
      );
    }

    if (!this.allowedTransitions[pedido.estado].includes(nextStatus)) {
      throw new BadRequestException(
        `Transición de estado no permitida: ${pedido.estado} → ${nextStatus}.`,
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

    return this.findOne(id);
  }
}

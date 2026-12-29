import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateArrepentimientoDto } from './dto/create-arrepentimiento.dto';

// Sin 0/O ni 1/I/L, para que se pueda dictar por teléfono.
const ALFABETO = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

const INCLUDE = { pedido: { select: { id: true, estado: true, metodoPago: true, total: true } } };

function generarCodigo(): string {
  return `AR-${Array.from({ length: 8 }, () => ALFABETO[randomInt(ALFABETO.length)]).join('')}`;
}

/** Pedidos de revocación de compra (Disposición 954/2025). No cancelan ni reembolsan solos. */
@Injectable()
export class ArrepentimientosService {
  private readonly logger = new Logger(ArrepentimientosService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  /** Es público: la respuesta no dice si el pedido o la cuenta existen. */
  async crear(dto: CreateArrepentimientoDto) {
    const { codigo, createdAt } = await this.prisma.arrepentimiento.create({
      data: {
        codigo: generarCodigo(),
        email: dto.email,
        numeroPedido: dto.numeroPedido,
        comentario: dto.comentario,
        pedidoId: await this.buscarPedido(dto),
      },
    });

    if (this.mail.configurado) {
      this.mail
        .enviarMailArrepentimiento(dto.email, codigo)
        .catch((error: Error) => this.logger.warn(`Solicitud ${codigo} sin mail: ${error.message}`));
    }
    return { codigo, createdAt };
  }

  /** Primero las pendientes; dentro de cada grupo, las más nuevas. */
  findAll() {
    return this.prisma.arrepentimiento.findMany({
      include: INCLUDE,
      orderBy: [{ resueltoAt: { sort: 'desc', nulls: 'first' } }, { createdAt: 'desc' }],
    });
  }

  async resolver(id: string) {
    const { count } = await this.prisma.arrepentimiento.updateMany({
      where: { id, resueltoAt: null },
      data: { resueltoAt: new Date() },
    });
    const solicitud = await this.prisma.arrepentimiento.findUnique({ where: { id }, include: INCLUDE });
    if (!solicitud) throw new NotFoundException('No se encontró la solicitud.');
    if (count === 0) throw new ConflictException('Esta solicitud ya estaba resuelta.');
    return solicitud;
  }

  /** La tienda muestra los primeros 8 caracteres del id como número de pedido. */
  private async buscarPedido(dto: CreateArrepentimientoDto): Promise<string | undefined> {
    const numero = dto.numeroPedido?.replace(/^#/, '').toLowerCase();
    if (!numero || !/^[0-9a-f-]{8,36}$/.test(numero)) return undefined;
    const pedidos = await this.prisma.pedido.findMany({
      where: { id: { startsWith: numero }, usuario: { email: dto.email } },
      select: { id: true },
      take: 2,
    });
    return pedidos.length === 1 ? pedidos[0].id : undefined;
  }
}

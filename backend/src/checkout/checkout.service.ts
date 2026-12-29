import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { MetodoPago, Prisma, TipoEntrega, TipoItem } from '@prisma/client';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { ZONA_COBERTURA, ZONA_NOMBRE, normalizar } from './checkout.constants';
import { CreateCheckoutDto } from './dto/create-checkout.dto';

interface Linea {
  tipo: TipoItem;
  talleProductoId?: string;
  disenioPersonalizadoId?: string;
  cantidad: number;
  precioUnitario: Prisma.Decimal;
}

@Injectable()
export class CheckoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  async crearPedido(usuarioId: string, dto: CreateCheckoutDto) {
    this.validarEntregaYPago(dto);
    await this.validarCuenta(usuarioId);

    const direccionEntrega = [dto.direccion?.trim(), dto.localidad.trim()]
      .filter(Boolean)
      .join(', ');

    // Todo o nada: si falla un ítem (sin stock, inexistente), no queda nada a medias
    const creado = await this.prisma.$transaction(async (tx) => {
      const lineas: Linea[] = [];

      for (const item of dto.items) {
        if (item.tipo === TipoItem.CATALOGO) {
          if (!item.talleProductoId || item.disenioPersonalizadoId) {
            throw new BadRequestException(
              'Un ítem de catálogo debe indicar solo talleProductoId.',
            );
          }

          const talle = await tx.talleProducto.findUnique({
            where: { id: item.talleProductoId! },
            include: { producto: true },
          });
          if (!talle || !talle.producto.visible) {
            throw new NotFoundException('El producto o talle seleccionado no está disponible');
          }

          // Descuento condicional: evita vender de más si dos compras llegan a la vez
          const reservado = await tx.talleProducto.updateMany({
            where: { id: talle.id, stock: { gte: item.cantidad } },
            data: { stock: { decrement: item.cantidad } },
          });
          if (reservado.count === 0) {
            throw new BadRequestException(
              `Stock insuficiente para "${talle.producto.nombre}" talle ${talle.talle}`,
            );
          }

          lineas.push({
            tipo: TipoItem.CATALOGO,
            talleProductoId: talle.id,
            cantidad: item.cantidad,
            precioUnitario: talle.precio, // precio del servidor, nunca el del cliente
          });
        } else {
          if (!item.disenioPersonalizadoId || item.talleProductoId) {
            throw new BadRequestException(
              'Un ítem personalizado debe indicar solo disenioPersonalizadoId.',
            );
          }

          const diseno = await tx.disenioPersonalizado.findUnique({
            where: { id: item.disenioPersonalizadoId },
          });
          if (!diseno || diseno.usuarioId !== usuarioId) {
            throw new NotFoundException('Diseño personalizado no encontrado');
          }

          // El precio del diseño es solo un snapshot: el cobro usa la tabla
          // vigente de la remera lisa (fuente de verdad del servidor).
          const precio = await tx.precioRemeraLisa.findUnique({
            where: { id: 1 },
          });
          if (!precio) {
            throw new BadRequestException(
              `No hay precio configurado para la remera lisa.`,
            );
          }

          lineas.push({
            tipo: TipoItem.PERSONALIZADO,
            disenioPersonalizadoId: diseno.id,
            cantidad: item.cantidad,
            precioUnitario: precio.precio,
          });
        }
      }

      const total = lineas.reduce(
        (acc, l) => acc.add(l.precioUnitario.mul(l.cantidad)),
        new Prisma.Decimal(0),
      );

      const pedido = await tx.pedido.create({
        data: {
          usuarioId,
          metodoPago: dto.metodoPago,
          tipoEntrega: dto.tipoEntrega,
          direccionEntrega,
          telefonoContacto: dto.telefonoContacto ?? null,
          total,
        },
      });

      await tx.itemPedido.createMany({
        data: lineas.map((l) => ({ pedidoId: pedido.id, ...l })),
      });

      return tx.pedido.findUnique({
        where: { id: pedido.id },
        include: { items: true },
      });
    });

    // Con Mercado Pago se avisa recién cuando existe el link de pago.
    if (creado && dto.metodoPago === MetodoPago.EFECTIVO) {
      void this.mail.notificarPedido(creado.id);
    }
    return creado;
  }

  // Los avisos del pedido van por mail: el correo tiene que ser del comprador.
  private async validarCuenta(usuarioId: string) {
    if (!this.mail.configurado) return;
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      select: { emailVerificadoAt: true },
    });
    if (!usuario?.emailVerificadoAt) {
      throw new ForbiddenException('Confirmá tu correo antes de comprar. Te enviamos un enlace por mail.');
    }
  }

  // La zona de cobertura rige para toda venta; RN-02 y RN-03 suman sus condiciones.
  private validarEntregaYPago(dto: CreateCheckoutDto) {
    if (!ZONA_COBERTURA.includes(normalizar(dto.localidad))) {
      throw new BadRequestException(`Por ahora solo vendemos y entregamos en ${ZONA_NOMBRE}`);
    }

    if (
      dto.metodoPago === MetodoPago.EFECTIVO &&
      dto.tipoEntrega !== TipoEntrega.ENCUENTRO_LOCAL
    ) {
      throw new BadRequestException('El pago en efectivo solo aplica con encuentro local');
    }

    if (dto.tipoEntrega === TipoEntrega.ENVIO_EN_EL_DIA && !dto.direccion?.trim()) {
      throw new BadRequestException('La dirección es obligatoria para el envío en el día');
    }
  }
}

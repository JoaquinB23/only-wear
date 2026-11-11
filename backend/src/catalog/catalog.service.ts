import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCatalogDto } from './dto/create-catalog.dto';
import { CreateTalleProductoDto } from './dto/create-talle-producto.dto';
import { UpdateCatalogDto } from './dto/update-catalog.dto';
import { UpdateTalleProductoDto } from './dto/update-talle-producto.dto';

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  findPublic() {
    return this.prisma.producto.findMany({
      where: { visible: true },
      include: { talles: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  findAllForAdmin() {
    return this.prisma.producto.findMany({
      include: { talles: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOnePublic(id: string) {
    const producto = await this.prisma.producto.findUnique({
      where: { id },
      include: { talles: true },
    });

    if (!producto || !producto.visible) {
      throw new NotFoundException(`No se encontró el producto ${id}.`);
    }

    return producto;
  }

  async findOneForAdmin(id: string) {
    const producto = await this.prisma.producto.findUnique({
      where: { id },
      include: { talles: true },
    });

    if (!producto) {
      throw new NotFoundException(`No se encontró el producto ${id}.`);
    }

    return producto;
  }

  create(dto: CreateCatalogDto) {
    const { talles, ...producto } = dto;

    return this.prisma.producto.create({
      data: {
        ...producto,
        ...(talles && {
          talles: {
            create: talles.map(({ talle, precio, stock }) => ({
              talle,
              precio,
              ...(stock !== undefined && { stock }),
            })),
          },
        }),
      },
      include: { talles: true },
    });
  }

  async update(id: string, dto: UpdateCatalogDto) {
    await this.ensureProductExists(id);
    const { talles, ...producto } = dto;

    return this.prisma.producto.update({
      where: { id },
      data: {
        ...producto,
        ...(talles !== undefined && {
          talles: {
            upsert: talles.map(({ talle, precio, stock }) => ({
              where: { productoId_talle: { productoId: id, talle } },
              create: {
                talle,
                precio,
                ...(stock !== undefined && { stock }),
              },
              update: {
                precio,
                ...(stock !== undefined && { stock }),
              },
            })),
          },
        }),
      },
      include: { talles: true },
    });
  }

  async setVisibility(id: string, visible: boolean) {
    await this.ensureProductExists(id);

    return this.prisma.producto.update({
      where: { id },
      data: { visible },
      include: { talles: true },
    });
  }

  hide(id: string) {
    return this.setVisibility(id, false);
  }

  async createSize(productId: string, dto: CreateTalleProductoDto) {
    await this.ensureProductExists(productId);

    return this.prisma.talleProducto.create({
      data: {
        productoId: productId,
        talle: dto.talle,
        precio: dto.precio,
        ...(dto.stock !== undefined && { stock: dto.stock }),
      },
    });
  }

  async updateSize(
    productId: string,
    sizeId: string,
    dto: UpdateTalleProductoDto,
  ) {
    const size = await this.prisma.talleProducto.findUnique({
      where: { id: sizeId },
      select: { id: true, productoId: true },
    });

    if (!size || size.productoId !== productId) {
      throw new NotFoundException(
        `No se encontró el talle ${sizeId} para el producto ${productId}.`,
      );
    }

    return this.prisma.talleProducto.update({
      where: { id: sizeId },
      data: dto,
    });
  }

  async removeSize(productId: string, sizeId: string) {
    const size = await this.prisma.talleProducto.findUnique({
      where: { id: sizeId },
      select: { id: true, productoId: true },
    });

    if (!size || size.productoId !== productId) {
      throw new NotFoundException(
        `No se encontró el talle ${sizeId} para el producto ${productId}.`,
      );
    }

    // La FK con ON DELETE RESTRICT de ItemPedido.talleProductoId impide borrar
    // un talle usado en un pedido, incluso si otro pedido se crea después del
    // conteo. El conteo solo agrega un mensaje de error más claro.
    const orderItemCount = await this.prisma.itemPedido.count({
      where: { talleProductoId: sizeId },
    });

    if (orderItemCount > 0) {
      throw new ConflictException(
        'No se puede eliminar un talle que ya aparece en pedidos.',
      );
    }

    return this.prisma.talleProducto.delete({ where: { id: sizeId } });
  }

  private async ensureProductExists(id: string) {
    const producto = await this.prisma.producto.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!producto) {
      throw new NotFoundException(`No se encontró el producto ${id}.`);
    }
  }
}
